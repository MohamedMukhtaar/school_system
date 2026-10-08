import React, { useEffect, useState } from "react";
import { loadAll } from "../lib/remoteCollections";

let loaded = false;

/** Waits once (after login) until the school's tables have arrived from the database, so every page opens with its data. */
export default function DataGate({ children }: { children: React.ReactNode }) {
    const [ready, setReady] = useState(loaded);
    useEffect(() => {
        if (loaded) return;
        let alive = true;
        loadAll().finally(() => { loaded = true; if (alive) setReady(true); });
        return () => { alive = false; };
    }, []);
    if (ready) return <>{children}</>;
    return <div className="data-gate" role="status" aria-live="polite"><span className="data-gate-spinner"/><b>Loading school data…</b><small>Students, classes, attendance, exams and fees for this branch</small></div>;
}
