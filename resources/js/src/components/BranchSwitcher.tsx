import { useEffect, useState } from "react";
import { useT } from "../lib/i18n";
import Icon from "./Icon";
import axiosInstance from "../utils/axios";
import { currentBranchId, setCurrentBranchId } from "../lib/remote";
import { usePermission } from "../hooks/usePermission";

type Branch = { id: string; name: string; code: string };

/** Header control: the branch every screen works in. Changing it reloads the screens with that branch's data. */
export default function BranchSwitcher() {
    const [branches, setBranches] = useState<Branch[]>([]);
    const [current, setCurrent] = useState(currentBranchId());
    const { hasPermission } = usePermission();
    const { tr } = useT();
    const canViewAll = hasPermission("view all branches");

    useEffect(() => {
        axiosInstance.get("/branches").then(r => {
            const list: Branch[] = (r.data?.data || []).filter((b: any) => b.status === "active").map((b: any) => ({ id: String(b.id), name: b.name, code: b.code }));
            setBranches(list);
            // first visit, or a branch the user can no longer open: use the branch the server chose (their default)
            if (!current || (current !== "all" && !list.some(b => b.id === current))) {
                axiosInstance.get("/branches/current").then(res => {
                    const id = String(res.data?.data?.branch?.id || "");
                    if (!id) return;
                    const changed = !!current && current !== id;
                    setCurrentBranchId(id); setCurrent(id);
                    if (changed) window.location.reload();
                }).catch(() => undefined);
            }
        }).catch(() => undefined);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    if (!branches.length) return null;
    const change = (id: string) => { if (id === current) return; setCurrentBranchId(id); window.location.reload(); };
    return <label className="branch-switcher" title="Branch you are working in">
        <Icon name="building" size={15}/>
        {branches.length === 1 && !canViewAll
            ? <span>{branches[0].name}</span>
            : <select value={current} onChange={e => change(e.target.value)} aria-label="Branch">
                {canViewAll && <option value="all">{tr("All Branches")}</option>}
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>}
    </label>;
}
