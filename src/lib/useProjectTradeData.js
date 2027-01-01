import { useCallback, useEffect, useState } from "react";
import { commitProjectUpdate, inferTradeDataActivity } from "./projectActivity";
import { supabase } from "./supabase";
import { parseProjectTradeData } from "../types/tradeDocuments";
export function useProjectTradeData(projectId) {
    const [tradeData, setTradeData] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const load = useCallback(async () => {
        setLoading(true);
        const { data, error: err } = await supabase
            .from("projects")
            .select("data")
            .eq("id", projectId)
            .single();
        setLoading(false);
        if (err) {
            setError(err.message);
            return;
        }
        setTradeData(parseProjectTradeData(data?.data));
    }, [projectId]);
    useEffect(() => {
        void load();
    }, [load]);
    const save = useCallback(async (next, activityOverride) => {
        setSaving(true);
        setError(null);
        const activity = activityOverride ?? inferTradeDataActivity(tradeData, next);
        const err = await commitProjectUpdate({
            projectId,
            mergeData: next,
            activity,
        });
        setSaving(false);
        if (err) {
            setError(err);
            return false;
        }
        setTradeData(next);
        return true;
    }, [projectId, tradeData]);
    return { tradeData, setTradeData, loading, saving, error, setError, load, save };
}
