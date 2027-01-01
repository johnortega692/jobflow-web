import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useRef, useState, } from "react";
import { useNavigate } from "react-router-dom";
import { UnsavedChangesDialog } from "../components/UnsavedChangesDialog";
const UnsavedNavigationContext = createContext(null);
export function UnsavedNavigationProvider({ children }) {
    const navigate = useNavigate();
    const guardRef = useRef(null);
    const [dirty, setDirty] = useState(false);
    const [pendingTo, setPendingTo] = useState(null);
    const [dialogSaving, setDialogSaving] = useState(false);
    const registerGuard = useCallback((guard) => {
        guardRef.current = guard;
        setDirty(guard?.isDirty() ?? false);
    }, []);
    const requestNavigation = useCallback((to, e) => {
        const guard = guardRef.current;
        if (!guard?.isDirty())
            return true;
        e?.preventDefault();
        setPendingTo(to);
        return false;
    }, []);
    useEffect(() => {
        if (!dirty)
            return;
        const onBeforeUnload = (e) => {
            e.preventDefault();
        };
        window.addEventListener("beforeunload", onBeforeUnload);
        return () => window.removeEventListener("beforeunload", onBeforeUnload);
    }, [dirty]);
    async function onDialogSave() {
        const guard = guardRef.current;
        const to = pendingTo;
        if (!guard || !to)
            return;
        setDialogSaving(true);
        const ok = await guard.save();
        setDialogSaving(false);
        if (!ok)
            return;
        setPendingTo(null);
        setDirty(false);
        navigate(to);
    }
    function onDialogDiscard() {
        const guard = guardRef.current;
        const to = pendingTo;
        if (!guard || !to)
            return;
        guard.discard();
        setPendingTo(null);
        setDirty(false);
        navigate(to);
    }
    function onDialogCancel() {
        setPendingTo(null);
    }
    const value = {
        registerGuard,
        requestNavigation,
    };
    return (_jsxs(UnsavedNavigationContext.Provider, { value: value, children: [children, pendingTo && guardRef.current && (_jsx(UnsavedChangesDialog, { targetLabel: guardRef.current.sectionLabel, saving: dialogSaving, onSave: () => void onDialogSave(), onDiscard: onDialogDiscard, onCancel: onDialogCancel }))] }));
}
export function useUnsavedNavigation() {
    const ctx = useContext(UnsavedNavigationContext);
    if (!ctx) {
        throw new Error("useUnsavedNavigation must be used within UnsavedNavigationProvider");
    }
    return ctx;
}
export function useUnsavedNavigationGuard(opts) {
    const { registerGuard } = useUnsavedNavigation();
    const { enabled = true, sectionLabel, isDirty, onSave, onDiscard } = opts;
    const onSaveRef = useRef(onSave);
    const onDiscardRef = useRef(onDiscard);
    onSaveRef.current = onSave;
    onDiscardRef.current = onDiscard;
    useEffect(() => {
        if (!enabled) {
            registerGuard(null);
            return;
        }
        registerGuard({
            sectionLabel,
            isDirty: () => isDirty,
            save: () => onSaveRef.current(),
            discard: () => onDiscardRef.current(),
        });
        return () => registerGuard(null);
    }, [enabled, sectionLabel, isDirty, registerGuard]);
}
