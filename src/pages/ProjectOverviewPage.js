import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { JobInfoSetupDrawer } from "../components/jobinfo/JobInfoSetupDrawer";
import { ProjectStartupChecklist } from "../components/jobinfo/ProjectStartupChecklist";
import { ProjectDashboardHeader } from "../components/jobinfo/ProjectDashboardHeader";
import { NeedsAttentionStrip } from "../components/jobinfo/NeedsAttentionStrip";
import { DashboardMetricCards } from "../components/jobinfo/DashboardMetricCards";
import { ProjectWeatherCard } from "../components/jobinfo/ProjectWeatherCard";
import { listProjectBrushouts } from "../lib/approvedBrushouts";
import { parseProjectDataBlob } from "../lib/jobInfo";
import { isRfiClosed } from "../lib/rfiStatus";
import { supabase } from "../lib/supabase";
import { buildAttentionItems, jobSetupStepCounts, parseDashboardStartupItems, paintSubmittalStageLabel, resolveDashboardPaintTracker, startupTaskCounts, } from "../lib/projectDashboardSnapshot";
import { loadDefaultStartupItems } from "../lib/projectStartupItems";
import { corAttentionLabel, listOpenCorNotes, subscribeProjectNotesChanged } from "../lib/projectNotes";
export function ProjectOverviewPage() {
    const { project: initial, projectId, setProject: setProjectCtx } = useOutletContext();
    const navigate = useNavigate();
    const [project, setProject] = useState(initial);
    const [setupOpen, setSetupOpen] = useState(false);
    const [setupInitialTab, setSetupInitialTab] = useState("info");
    const [activityRefreshKey, setActivityRefreshKey] = useState(0);
    const [startupItems, setStartupItems] = useState(() => parseDashboardStartupItems(initial));
    const [startupFocus, setStartupFocus] = useState(null);
    const [noteFocus, setNoteFocus] = useState(null);
    const [corNotes, setCorNotes] = useState([]);
    const [brushoutsAdded, setBrushoutsAdded] = useState(null);
    const [openRfis, setOpenRfis] = useState([]);
    const startupRef = useRef(null);
    useEffect(() => {
        setProject(initial);
        void loadDefaultStartupItems().then(() => {
            setStartupItems(parseDashboardStartupItems(initial));
        });
    }, [initial]);
    useEffect(() => {
        void (async () => {
            await loadDefaultStartupItems();
            const { data } = await supabase.from("projects").select("data").eq("id", projectId).single();
            const blob = parseProjectDataBlob(data?.data);
            const nextProject = { ...project, data: blob };
            setStartupItems(parseDashboardStartupItems(nextProject));
        })();
    }, [projectId, activityRefreshKey, project.jobInfo.public_works, project.jobInfo.start_date]);
    useEffect(() => {
        let cancelled = false;
        setBrushoutsAdded(null);
        void listProjectBrushouts(projectId)
            .then((rows) => {
            if (!cancelled)
                setBrushoutsAdded(rows.some((row) => row.approved));
        })
            .catch(() => {
            if (!cancelled)
                setBrushoutsAdded(false);
        });
        return () => {
            cancelled = true;
        };
    }, [projectId, activityRefreshKey]);
    useEffect(() => {
        let cancelled = false;
        void supabase
            .from("rfis")
            .select("id, rfi_number, subject, status")
            .eq("project_id", projectId)
            .then(({ data }) => {
            if (cancelled)
                return;
            const open = (data ?? []).filter((row) => !isRfiClosed(row.status));
            open.sort((a, b) => (a.rfi_number ?? "").localeCompare(b.rfi_number ?? "", undefined, { numeric: true }));
            setOpenRfis(open);
        });
        return () => {
            cancelled = true;
        };
    }, [projectId, activityRefreshKey]);
    useEffect(() => {
        let cancelled = false;
        function loadCorNotes() {
            void listOpenCorNotes(projectId)
                .then((rows) => {
                if (!cancelled)
                    setCorNotes(rows);
            })
                .catch(() => {
                if (!cancelled)
                    setCorNotes([]);
            });
        }
        loadCorNotes();
        const unsubscribe = subscribeProjectNotesChanged(loadCorNotes);
        return () => {
            cancelled = true;
            unsubscribe();
        };
    }, [projectId]);
    const paintTracker = useMemo(() => resolveDashboardPaintTracker(project), [project]);
    const submittalStage = paintSubmittalStageLabel(paintTracker);
    const attentionItems = useMemo(() => {
        const rfiItems = openRfis.map((rfi) => {
            const number = String(parseInt(rfi.rfi_number ?? "", 10) || rfi.rfi_number || "").padStart(3, "0");
            const subject = rfi.subject?.trim();
            return {
                id: `rfi-${rfi.id}`,
                label: subject ? `RFI ${number} · ${subject}` : `RFI ${number}`,
                kind: "rfi",
                rfiId: rfi.id,
            };
        });
        const corItems = corNotes.map((note) => ({
            id: `cor-${note.id}`,
            label: corAttentionLabel(note.body),
            kind: "cor",
            noteId: note.id,
        }));
        return [...corItems, ...rfiItems, ...buildAttentionItems(project, startupItems)];
    }, [corNotes, openRfis, project, startupItems]);
    const jobSetupCounts = jobSetupStepCounts(project);
    const startupCounts = startupTaskCounts(startupItems);
    function openJobSetup(tab = "info") {
        setSetupInitialTab(tab);
        setSetupOpen(true);
    }
    const openMaterialTracker = useCallback((tab = "paint") => {
        navigate(`/projects/${projectId}/material-tracker${tab === "wallcovering" ? "?tab=wallcovering" : ""}`);
    }, [navigate, projectId]);
    function onSaved(next) {
        setProject(next);
        setProjectCtx(next);
        setStartupItems(parseDashboardStartupItems(next));
        setActivityRefreshKey((k) => k + 1);
    }
    const scrollToStartup = useCallback(() => {
        startupRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, []);
    const clearStartupFocus = useCallback(() => setStartupFocus(null), []);
    const clearNoteFocus = useCallback(() => setNoteFocus(null), []);
    function onAttentionItem(item) {
        if (item.kind === "cor" && item.noteId) {
            setNoteFocus(item.noteId);
            startupRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
        }
        if (item.kind === "rfi" && item.rfiId) {
            void navigate(`/projects/${projectId}/rfis/${item.rfiId}`);
            return;
        }
        if (item.kind === "setup" || item.openJobSetup) {
            openJobSetup("info");
            return;
        }
        if (item.kind === "startup-item" && item.group && item.itemId) {
            setStartupFocus({ group: item.group, itemId: item.itemId });
            scrollToStartup();
        }
    }
    const metrics = useMemo(() => {
        const jobComplete = jobSetupCounts.total > 0 && jobSetupCounts.done === jobSetupCounts.total;
        const startupComplete = startupCounts.total > 0 && startupCounts.done === startupCounts.total;
        const startupLeft = startupCounts.total - startupCounts.done;
        const submittalStatus = submittalStage === "Approved" ? "ok" : submittalStage === "Ordered" || submittalStage === "Submitted" ? "warn" : "muted";
        return [
            {
                id: "job-setup",
                label: "Job info",
                value: `${jobSetupCounts.done}/${jobSetupCounts.total}`,
                detail: jobComplete ? "Complete" : undefined,
                status: jobComplete ? "ok" : "warn",
                onClick: () => openJobSetup("info"),
            },
            {
                id: "startup",
                label: "Startup",
                value: startupCounts.total ? `${startupCounts.done}/${startupCounts.total}` : "—",
                detail: !startupCounts.total
                    ? undefined
                    : startupComplete
                        ? "Complete"
                        : `${startupLeft} ${startupLeft === 1 ? "item" : "items"} left`,
                status: startupComplete ? "ok" : "warn",
                onClick: () => openJobSetup("startup"),
            },
            {
                id: "submittal",
                label: "Submittal",
                value: submittalStage,
                detail: paintTracker.followUp.trim() ? `Follow up ${paintTracker.followUp.trim()}` : undefined,
                status: submittalStatus,
                onClick: () => openMaterialTracker("paint"),
            },
            {
                id: "brush-outs",
                label: "Brush-outs",
                value: brushoutsAdded == null ? "—" : brushoutsAdded ? "Added" : "Not added",
                detail: paintTracker.paintVendor.trim() || undefined,
                status: brushoutsAdded === true ? "ok" : "muted",
                onClick: () => {
                    void navigate(`/projects/${projectId}/approved-brushouts`);
                },
            },
        ];
    }, [
        jobSetupCounts,
        startupCounts,
        submittalStage,
        paintTracker.followUp,
        paintTracker.paintVendor,
        brushoutsAdded,
        openMaterialTracker,
        navigate,
        projectId,
    ]);
    return (_jsxs("div", { className: "stack job-dashboard", children: [_jsxs("div", { className: "card job-dashboard-summary", children: [_jsx(ProjectDashboardHeader, { project: project, attentionCount: attentionItems.length, paintTracker: paintTracker, onOpenJobSetup: () => openJobSetup("info") }), _jsx(DashboardMetricCards, { metrics: metrics })] }), _jsx(NeedsAttentionStrip, { items: attentionItems, onItemClick: onAttentionItem }), project.is_exterior === true ? _jsx(ProjectWeatherCard, { projectId: projectId }) : null, _jsx("div", { ref: startupRef, children: _jsx(ProjectStartupChecklist, { project: project, projectId: projectId, jobInfoComplete: jobSetupCounts.done === jobSetupCounts.total, onOpenJobSetup: () => openJobSetup("info"), onConfigureStartup: () => openJobSetup("startup"), onActivity: () => setActivityRefreshKey((k) => k + 1), onProjectUpdate: (next) => {
                        setProject(next);
                        setProjectCtx(next);
                        setStartupItems(parseDashboardStartupItems(next));
                    }, focus: startupFocus, onFocusHandled: clearStartupFocus, noteFocus: noteFocus, onNoteFocusHandled: clearNoteFocus, refreshKey: activityRefreshKey }) }), _jsx(JobInfoSetupDrawer, { open: setupOpen, project: project, projectId: projectId, onClose: () => setSetupOpen(false), onSaved: onSaved, initialTab: setupInitialTab, activityRefreshKey: activityRefreshKey })] }));
}
