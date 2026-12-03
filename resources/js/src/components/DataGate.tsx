import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useT } from "../lib/i18n";
import { loadAll } from "../lib/remoteCollections";
import { resetAll } from "../lib/remote";
import type { IRootState } from "../store";

let loadedForUser: number | null = null;

/** Waits once (after login) until the school's tables have arrived from the database, so every page opens with its data. */
export default function DataGate({ children }: { children: React.ReactNode }) {
    const userId = useSelector((state: IRootState) => state.auth.user?.id ?? null);
    const [ready, setReady] = useState(loadedForUser === userId);
    const { tr } = useT();
    useEffect(() => {
        if (loadedForUser === userId) { setReady(true); return; }
        let alive = true;
        setReady(false);
        resetAll();
        loadAll().finally(() => {
            loadedForUser = userId;
            if (alive) setReady(true);
        });
        return () => { alive = false; };
    }, [userId]);
    if (ready) return <>{children}</>;
    return <div className="data-gate" role="status" aria-live="polite"><span className="data-gate-spinner"/><b>{tr("Loading school data…")}</b><small>{tr("Students, classes, attendance, exams and fees for this branch")}</small></div>;
}
