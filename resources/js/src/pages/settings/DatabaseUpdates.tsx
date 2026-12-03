import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import axiosInstance from "../../utils/axios";

type MigrationStatus = {
    database_ok: boolean;
    pending_migrations: string[];
    can_update: boolean;
};

export default function DatabaseUpdates() {
    const [status, setStatus] = useState<MigrationStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);

    const refresh = useCallback(async () => {
        setLoading(true);
        try {
            const response = await axiosInstance.get("/system/status");
            setStatus(response.data.data as MigrationStatus);
        } catch (error: any) {
            toast.error(error?.response?.data?.message || "Could not check database updates");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void refresh(); }, [refresh]);

    const migrate = async () => {
        setUpdating(true);
        try {
            const response = await axiosInstance.post("/system/migrate");
            toast.success(response.data.message || "Database updates applied");
            await refresh();
        } catch (error: any) {
            toast.error(error?.response?.data?.message || "Database update failed");
        } finally {
            setUpdating(false);
        }
    };

    const pending = status?.pending_migrations || [];
    return <div className="database-updates">
        <div className="settings-title">
            <div><h2>Database Updates</h2><p>Check for and apply database migrations included with this app version.</p></div>
            <button type="button" className="btn btn-light" onClick={() => void refresh()} disabled={loading || updating}><Icon name="refresh" size={15}/> Check again</button>
        </div>
        <section className="database-update-card">
            <div className="database-update-summary">
                <span className={`database-update-indicator ${pending.length ? "pending" : "current"}`}><Icon name={pending.length ? "logs" : "check"} size={18}/></span>
                <div><b>{loading ? "Checking database…" : pending.length ? `${pending.length} update${pending.length === 1 ? "" : "s"} available` : "Database is up to date"}</b><p>{loading ? "Checking for unapplied migrations." : pending.length ? "Apply the pending updates to bring the database in line with this app version." : "No pending migrations were found."}</p></div>
            </div>
            {!!pending.length && <div className="database-migration-list"><b>Pending migrations</b>{pending.map(name => <code key={name}>{name}</code>)}</div>}
            <div className="database-update-footer">
                <span>{status?.can_update ? "Only administrators can apply database updates." : "Your account does not have permission to apply database updates."}</span>
                <button type="button" className="btn btn-primary" onClick={() => void migrate()} disabled={loading || updating || !pending.length || !status?.can_update}><Icon name="refresh" size={15}/>{updating ? "Applying updates…" : "Run migrations"}</button>
            </div>
        </section>
    </div>;
}
