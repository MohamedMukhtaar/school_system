import { useEffect, useState } from "react";
import { toast } from "sonner";
import Icon from "./Icon";
import axiosInstance from "../utils/axios";
import { useT } from "../lib/i18n";
import { apiError } from "../lib/remote";

/**
 * Shown when the code is newer than the database (migrations not run yet): pages would fail with
 * "table / column not found". An administrator can apply the updates with one click.
 */
export default function DatabaseUpdateBanner() {
    const [pending, setPending] = useState<string[]>([]);
    const [canUpdate, setCanUpdate] = useState(false);
    const [busy, setBusy] = useState(false);
    const { tr } = useT();

    useEffect(() => {
        axiosInstance.get("/system/status").then(r => {
            setPending(r.data?.data?.pending_migrations || []);
            setCanUpdate(!!r.data?.data?.can_update);
        }).catch(() => undefined);
    }, []);

    if (!pending.length) return null;
    const update = async () => {
        setBusy(true);
        try {
            const r = await axiosInstance.post("/system/migrate");
            toast.success(r.data?.message || "Database updated");
            window.setTimeout(() => window.location.reload(), 800);
        } catch (error) { toast.error(apiError(error)); setBusy(false); }
    };
    return <div className="db-update-banner" role="alert">
        <Icon name="alert" size={18}/>
        <div><b>The database needs {pending.length} update{pending.length === 1 ? "" : "s"}.</b>
            <span>{canUpdate ? " Some pages will show errors until it is updated." : " Ask an administrator to update it (or run php artisan migrate)."}</span></div>
        {canUpdate && <button className="btn btn-primary" disabled={busy} onClick={() => void update()}>{busy ? tr("Updating…") : tr("Update now")}</button>}
    </div>;
}
