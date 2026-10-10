import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Icon from "../../components/Icon";
import { roleApi } from "../../services/role";
import { IRole } from "../../types";
import { ACTIONS, Module, isAdmin, pretty, sentence, setKey } from "./roleUtils";

type Props = {
    role: IRole;
    modules: Module[];
    matrixNames: string[];
    loading: boolean;
    onClose: () => void;
};

/** Full-page module × action permission grid for one role. */
export default function PermissionMatrix({ role, modules, matrixNames, loading, onClose }: Props) {
    const client = useQueryClient();
    const [checked, setChecked] = useState<Set<string>>(() => new Set(isAdmin(role)
        ? matrixNames
        : (role.permissions || []).map(permission => permission.name).filter(item => matrixNames.includes(item))));
    const [checkedBase] = useState(() => setKey(checked));
    const [matrixSearch, setMatrixSearch] = useState("");

    const locked = isAdmin(role);
    const setMany = (names: string[], on: boolean) => {
        if (locked) return void toast.info("Admin always has every permission");
        setChecked(current => { const next = new Set(current); names.forEach(item => on ? next.add(item) : next.delete(item)); return next; });
    };
    const visibleModules = modules.filter(module => pretty(module.name).toLowerCase().includes(matrixSearch.trim().toLowerCase()));
    const visibleNames = visibleModules.flatMap(module => Object.values(module.cells) as string[]);
    const allVisibleChecked = visibleNames.length > 0 && visibleNames.every(item => checked.has(item));
    const saveMatrix = async () => {
        // keep any permissions the matrix cannot show (other verbs) exactly as they were
        const untouched = (role.permissions || []).map(permission => permission.name).filter(item => !matrixNames.includes(item));
        try {
            await roleApi.assignPermissions(role.id, [...untouched, ...checked]);
            toast.success(`Permissions saved for ${pretty(role.name)}`);
            client.invalidateQueries({ queryKey: ["roles"] });
            onClose();
        } catch (error: any) { toast.error(error?.message || "Could not save permissions"); }
    };

    return <div className="set-page role-matrix-page">
        <div className="set-head">
            <div><h2>Permission</h2><p>Manage permissions for <b>{pretty(role.name)}</b></p></div>
            <div className="set-head-tools">
                <button className="btn btn-outline-dark" onClick={onClose}><Icon name="arrowLeft" size={15}/> Back to Roles</button>
                <button className="btn btn-primary" onClick={saveMatrix} disabled={locked || setKey(checked) === checkedBase}>Save Permissions</button>
            </div>
        </div>
        <section className="panel set-matrix">
            <div className="set-matrix-toolbar">
                <div className="set-matrix-left">
                    <div className="table-search">
                        <Icon name="search" size={16}/>
                        <input value={matrixSearch} onChange={e => setMatrixSearch(e.target.value)} placeholder="Search permissions" aria-label="Search permissions"/>
                    </div>
                    <label className="set-check"><input type="checkbox" checked={allVisibleChecked} disabled={locked} onChange={() => setMany(visibleNames, !allVisibleChecked)}/> Check all</label>
                </div>
                <span>Role: <b>{pretty(role.name)}</b></span>
            </div>
            {locked && <div className="set-note"><Icon name="shield" size={16}/> The Admin role always has every permission and cannot be changed.</div>}
            <div className="table-wrap"><table>
                <thead><tr><th>Menu</th><th>Allow All</th>{ACTIONS.map(action => <th key={action}>{sentence(action)}</th>)}</tr></thead>
                <tbody>
                    {visibleModules.map(module => {
                        const names = Object.values(module.cells) as string[];
                        const all = names.every(item => checked.has(item));
                        return <tr key={module.name}>
                            <td>{pretty(module.name)}</td>
                            <td><input type="checkbox" aria-label={`Allow all ${module.name}`} checked={all} disabled={locked} onChange={() => setMany(names, !all)}/></td>
                            {ACTIONS.map(action => {
                                const permission = module.cells[action];
                                return <td key={action}>
                                    {permission
                                        ? <input type="checkbox" aria-label={permission} checked={checked.has(permission)} disabled={locked} onChange={() => setMany([permission], !checked.has(permission))}/>
                                        : <span className="set-dash">—</span>}
                                </td>;
                            })}
                        </tr>;
                    })}
                    {!visibleModules.length && <tr>
                        <td colSpan={ACTIONS.length + 2} className="dt-empty"><b>{loading ? "Loading permissions…" : "No modules match your search."}</b></td>
                    </tr>}
                </tbody>
            </table></div>
        </section>
    </div>;
}
