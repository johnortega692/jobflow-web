import { useCallback, useRef } from "react";
/** Track draft edits vs last loaded or saved snapshot. */
export function useTradeDraftDirty(state, ready) {
    const baselineRef = useRef(null);
    const isDirtyRef = useRef(false);
    if (!ready) {
        baselineRef.current = null;
        isDirtyRef.current = false;
    }
    else if (baselineRef.current === null) {
        baselineRef.current = JSON.stringify(state);
        isDirtyRef.current = false;
    }
    else {
        isDirtyRef.current = JSON.stringify(state) !== baselineRef.current;
    }
    const syncBaseline = useCallback((snapshot) => {
        baselineRef.current = JSON.stringify(snapshot);
        isDirtyRef.current = false;
    }, []);
    const markSaved = useCallback(() => {
        baselineRef.current = JSON.stringify(state);
        isDirtyRef.current = false;
    }, [state]);
    const readBaseline = useCallback(() => {
        if (baselineRef.current === null)
            return null;
        return JSON.parse(baselineRef.current);
    }, []);
    return {
        isDirty: isDirtyRef.current,
        syncBaseline,
        markSaved,
        readBaseline,
    };
}
