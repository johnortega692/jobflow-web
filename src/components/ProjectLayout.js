import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router-dom";
import { UnsavedNavigationProvider, useUnsavedNavigation, } from "../contexts/UnsavedNavigationContext";
import { useAuth } from "../contexts/AuthContext";
import { ProjectNavIcon } from "./ProjectNavIcon";
import { PROJECT_DETAIL_MODULE_IDS, PROJECT_MODULES, PROJECT_NAV_SECTIONS, } from "../config/projectModules";
import { projectHasWallcovering } from "../lib/jobInfo";
import { fetchProjectIsDone, setProjectDone } from "../lib/projectDone";
import { supabase } from "../lib/supabase";
import { normalizeProject } from "../types/database";
const PINNED_NAV_GROUP_ID = "documents";
function sectionIdForModule(moduleId) {
    const section = PROJECT_NAV_SECTIONS.find((item) => item.label && item.modules.some((mod) => mod.id === moduleId));
    return section?.id ?? null;
}
/** The collapsible group for this page. Documents stays open on its own. */
function openGroupForModule(moduleId) {
    const sectionId = sectionIdForModule(moduleId);
    return sectionId && sectionId !== PINNED_NAV_GROUP_ID ? sectionId : null;
}
function matchModule(pathname, base) {
    let active = PROJECT_MODULES[0];
    let bestLen = -1;
    for (const mod of PROJECT_MODULES) {
        const modBase = mod.path ? `${base}/${mod.path}` : base;
        const exact = pathname === modBase;
        // Dashboard (empty path) only matches the project root — not every nested route.
        const nested = Boolean(mod.path) && pathname.startsWith(`${modBase}/`);
        if ((exact || nested) && modBase.length > bestLen) {
            bestLen = modBase.length;
            active = mod;
        }
    }
    const modBase = active.path ? `${base}/${active.path}` : base;
    const isDetailView = PROJECT_DETAIL_MODULE_IDS.has(active.id) &&
        pathname !== modBase &&
        pathname.startsWith(`${modBase}/`);
    return { activeModule: active, isDetailView };
}
function ProjectLayoutShell() {
    const { projectId } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const { isAdmin, roleLoading } = useAuth();
    const { requestNavigation } = useUnsavedNavigation();
    const [project, setProject] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isDone, setIsDone] = useState(false);
    const [doneBusy, setDoneBusy] = useState(false);
    const [doneError, setDoneError] = useState(null);
    const [navOpen, setNavOpen] = useState(false);
    const [navCollapsed, setNavCollapsed] = useState(() => {
        try {
            return localStorage.getItem("jobflow.project.nav-collapsed") === "1";
        }
        catch {
            return false;
        }
    });
    const [openGroupId, setOpenGroupId] = useState(() => {
        const basePath = projectId ? `/projects/${projectId}` : "";
        const initial = basePath ? matchModule(location.pathname, basePath).activeModule : PROJECT_MODULES[0];
        return openGroupForModule(initial.id);
    });
    function setNavCollapsedPersist(next) {
        setNavCollapsed(next);
        try {
            localStorage.setItem("jobflow.project.nav-collapsed", next ? "1" : "0");
        }
        catch {
            // ignore
        }
    }
    useEffect(() => {
        async function load() {
            if (!projectId)
                return;
            setLoading(true);
            setDoneError(null);
            const [{ data, error: err }, doneRes] = await Promise.all([
                supabase.from("projects").select("*").eq("id", projectId).single(),
                fetchProjectIsDone(projectId),
            ]);
            setLoading(false);
            if (err) {
                setError(err.message);
                return;
            }
            setProject(normalizeProject(data));
            setIsDone(doneRes.isDone);
            if (doneRes.error)
                setDoneError(doneRes.error);
        }
        void load();
    }, [projectId]);
    async function onToggleCompleted(nextDone) {
        if (!project || !projectId || doneBusy)
            return;
        const label = `${project.job_number} ${project.job_name}`.trim();
        if (nextDone) {
            const ok = window.confirm(`Mark ${label || "this project"} completed?\n\nIt will leave the active projects list, Manpower schedule, and Field Tools (ordering, Field View, digest emails, and order history). Field Tools receipt photos for this job will be deleted and cannot be restored.\n\nYou can reopen the job later or permanently delete it from Settings → Completed projects.`);
            if (!ok)
                return;
        }
        else {
            const ok = window.confirm(`Reopen ${label || "this project"} and return it to the active list, Manpower, and Field Tools?`);
            if (!ok)
                return;
        }
        setDoneBusy(true);
        setDoneError(null);
        const err = await setProjectDone(projectId, nextDone, label);
        setDoneBusy(false);
        if (err) {
            setDoneError(err);
            return;
        }
        setIsDone(nextDone);
        if (nextDone)
            navigate("/projects");
    }
    const base = projectId ? `/projects/${projectId}` : "";
    const { activeModule, isDetailView } = useMemo(() => (base ? matchModule(location.pathname, base) : { activeModule: PROJECT_MODULES[0], isDetailView: false }), [location.pathname, base]);
    useEffect(() => {
        setNavOpen(false);
    }, [location.pathname]);
    useEffect(() => {
        setOpenGroupId(openGroupForModule(activeModule.id));
    }, [activeModule.id]);
    function toggleNavGroup(id) {
        if (id === PINNED_NAV_GROUP_ID)
            return;
        setOpenGroupId((current) => (current === id ? null : id));
    }
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading project\u2026" });
    if (!project || !projectId) {
        return _jsx("p", { className: "banner banner-error", children: error ?? "Project not found" });
    }
    const showModule = (mod) => !mod.requiresWallcovering || projectHasWallcovering(project.jobInfo);
    return (_jsxs("div", { className: `project-shell${navOpen ? " project-shell--nav-open" : ""}${navCollapsed ? " project-shell--nav-collapsed" : ""}`, children: [navOpen && (_jsx("button", { type: "button", className: "project-nav-backdrop", "aria-label": "Close navigation", onClick: () => setNavOpen(false) })), navCollapsed ? (_jsx("button", { type: "button", className: "project-nav-expand", title: "Show panel", "aria-label": "Show panel", "aria-expanded": false, "aria-controls": "project-sidebar", onClick: () => setNavCollapsedPersist(false), children: "\u00BB" })) : null, _jsxs("aside", { id: "project-sidebar", className: "project-sidebar", "aria-label": "Project navigation", children: [_jsxs("div", { className: "project-sidebar-header", children: [_jsxs("div", { className: "project-sidebar-header-main", children: [_jsx("p", { className: "project-sidebar-job", children: project.job_number }), _jsx("p", { className: "project-sidebar-name", title: project.job_name, children: project.job_name })] }), _jsx("button", { type: "button", className: "project-nav-collapse", title: "Hide panel", "aria-label": "Hide panel", "aria-expanded": true, onClick: () => setNavCollapsedPersist(true), children: "\u00AB" })] }), _jsxs("nav", { className: "project-nav", "aria-label": "Project modules", children: [PROJECT_NAV_SECTIONS.map((section) => {
                                const modules = section.modules.filter(showModule);
                                if (!modules.length)
                                    return null;
                                const pinned = section.id === PINNED_NAV_GROUP_ID;
                                const expanded = !section.label || pinned || openGroupId === section.id;
                                return (_jsxs("div", { className: `project-nav-section${section.label && expanded ? " project-nav-section--open" : ""}`, children: [section.label ? (pinned ? (_jsxs("div", { className: "project-nav-group project-nav-group--fixed", children: [_jsxs("span", { className: "project-nav-group-main", children: [_jsx("svg", { className: "project-nav-group-chevron project-nav-group-chevron--open", width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M9 6l6 6l-6 6" }) }), _jsx("span", { className: "project-nav-section-label", children: section.label })] }), _jsx("span", { className: "project-nav-group-count", children: modules.length })] })) : (_jsxs("button", { type: "button", className: "project-nav-group", "aria-expanded": expanded, "aria-controls": `project-nav-${section.id}`, onClick: () => toggleNavGroup(section.id), children: [_jsxs("span", { className: "project-nav-group-main", children: [_jsx("svg", { className: `project-nav-group-chevron${expanded ? " project-nav-group-chevron--open" : ""}`, width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: _jsx("path", { d: "M9 6l6 6l-6 6" }) }), _jsx("span", { className: "project-nav-section-label", children: section.label })] }), _jsx("span", { className: "project-nav-group-count", children: modules.length })] }))) : null, expanded ? (_jsx("div", { className: "project-nav-section-links", id: section.label ? `project-nav-${section.id}` : undefined, children: modules.map((mod) => {
                                                const modTo = mod.path ? `${base}/${mod.path}` : base;
                                                return (_jsxs(NavLink, { to: modTo, end: mod.path === "", onClick: (e) => requestNavigation(modTo, e), className: ({ isActive }) => `project-nav-link${isActive ? " project-nav-link--active" : ""}${mod.ready ? "" : " project-nav-link--soon"}`, children: [_jsxs("span", { className: "project-nav-link-main", children: [_jsx(ProjectNavIcon, { id: mod.id }), _jsx("span", { className: "project-nav-label", children: mod.label })] }), !mod.ready && _jsx("span", { className: "module-soon", children: "Soon" })] }, mod.id));
                                            }) })) : null] }, section.id));
                            }), !roleLoading && isAdmin ? (_jsxs("div", { className: "project-sidebar-admin", children: [isDone ? (_jsx("button", { type: "button", className: "btn btn-ghost btn-sm project-sidebar-reopen-btn", disabled: doneBusy, onClick: () => void onToggleCompleted(false), children: doneBusy ? "Reopening…" : "Reopen project" })) : (_jsx("button", { type: "button", className: "btn btn-danger btn-sm project-sidebar-done-btn", disabled: doneBusy, onClick: () => void onToggleCompleted(true), children: doneBusy ? "Marking…" : "Mark completed" })), doneError ? _jsx("p", { className: "project-sidebar-done-error", children: doneError }) : null] })) : null] })] }), _jsxs("div", { className: "project-main", children: [_jsxs("div", { className: "project-main-toolbar", children: [_jsx("button", { type: "button", className: "btn btn-ghost project-nav-toggle", "aria-expanded": navOpen, "aria-controls": "project-sidebar", onClick: () => setNavOpen((open) => !open), children: navOpen ? "Close menu" : activeModule.label }), !isDetailView &&
                                activeModule.id !== "overview" &&
                                activeModule.id !== "rfis" &&
                                activeModule.id !== "excel-paste" &&
                                activeModule.id !== "submittals" &&
                                activeModule.id !== "orders" &&
                                activeModule.id !== "aha" && (_jsx("div", { className: "page-header project-page-header", children: _jsx("h1", { children: activeModule.label }) }))] }), isDone ? (_jsxs("div", { className: "banner banner-warn project-completed-banner", role: "status", children: ["This project is marked completed. It is hidden from the active projects list, Manpower, and Field Tools", !roleLoading && isAdmin ? " — admins can reopen it from the bottom of the project menu." : "."] })) : null, _jsx(Outlet, { context: { project, projectId, setProject } })] })] }));
}
export function ProjectLayout() {
    return (_jsx(UnsavedNavigationProvider, { children: _jsx(ProjectLayoutShell, {}) }));
}
