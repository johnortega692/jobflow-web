import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, } from "react";
import { isAppAdmin, loadUserProfileAuth } from "../lib/appRole";
import { loadStartupChecklistDefaultEnabled, clearStartupChecklistDefaultsCache } from "../lib/startupChecklistDefaults";
import { supabase } from "../lib/supabase";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
    const [session, setSession] = useState(null);
    const [loading, setLoading] = useState(true);
    const [appRole, setAppRole] = useState(null);
    const [isApproved, setIsApproved] = useState(false);
    const [jobRole, setJobRole] = useState("");
    const [settingsTabAccess, setSettingsTabAccess] = useState(null);
    const [loadedForUserId, setLoadedForUserId] = useState(null);
    const profileRequest = useRef(0);
    const sessionUserId = session?.user?.id ?? null;
    // True on the same render a user appears, until that user's profile is read.
    const roleLoading = sessionUserId !== null && loadedForUserId !== sessionUserId;
    const applyProfile = useCallback((userId, profile) => {
        setAppRole(profile.appRole);
        setIsApproved(profile.isApproved);
        setJobRole(profile.jobRole);
        setSettingsTabAccess(profile.settingsTabAccess);
        setLoadedForUserId(userId);
    }, []);
    const clearProfile = useCallback(() => {
        setAppRole(null);
        setIsApproved(false);
        setJobRole("");
        setSettingsTabAccess(null);
        setLoadedForUserId(null);
    }, []);
    const refreshProfile = useCallback(async () => {
        const userId = session?.user?.id;
        const request = ++profileRequest.current;
        if (!userId) {
            if (request !== profileRequest.current)
                return;
            clearProfile();
            return;
        }
        const profile = await loadUserProfileAuth(userId);
        if (request !== profileRequest.current)
            return;
        applyProfile(userId, profile);
    }, [applyProfile, clearProfile, session?.user?.id]);
    useEffect(() => {
        supabase.auth.getSession().then(({ data }) => {
            setSession(data.session);
            setLoading(false);
        });
        const { data: { subscription }, } = supabase.auth.onAuthStateChange((_event, next) => {
            setSession(next);
            setLoading(false);
        });
        return () => subscription.unsubscribe();
    }, []);
    useEffect(() => {
        void refreshProfile();
    }, [refreshProfile]);
    useEffect(() => {
        if (!session?.user) {
            clearStartupChecklistDefaultsCache();
            return;
        }
        void loadStartupChecklistDefaultEnabled();
    }, [session?.user?.id]);
    const signIn = useCallback(async (email, password) => {
        try {
            await supabase.auth.signOut({ scope: "local" });
        }
        catch {
            // A dead saved session should not block the password sign-in.
        }
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error)
            return error.message;
        if (data.session)
            setSession(data.session);
        if (!data.user)
            return null;
        const request = ++profileRequest.current;
        const profile = await loadUserProfileAuth(data.user.id);
        if (request !== profileRequest.current)
            return null;
        if (!profile.isApproved) {
            await supabase.auth.signOut();
            setSession(null);
            clearProfile();
            return "This account is not an office login. Ask an administrator to create one.";
        }
        applyProfile(data.user.id, profile);
        return null;
    }, [applyProfile, clearProfile]);
    const signOut = useCallback(async () => {
        profileRequest.current += 1;
        await supabase.auth.signOut();
        clearStartupChecklistDefaultsCache();
        setSession(null);
        clearProfile();
    }, [clearProfile]);
    const value = useMemo(() => ({
        session,
        user: session?.user ?? null,
        loading,
        appRole,
        roleLoading,
        isAdmin: isAppAdmin(appRole),
        isApproved,
        jobRole,
        settingsTabAccess,
        refreshProfile,
        signIn,
        signOut,
    }), [session, loading, appRole, roleLoading, isApproved, jobRole, settingsTabAccess, refreshProfile, signIn, signOut]);
    return _jsx(AuthContext.Provider, { value: value, children: children });
}
export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx)
        throw new Error("useAuth must be used within AuthProvider");
    return ctx;
}
