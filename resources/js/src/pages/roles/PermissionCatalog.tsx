import Icon from "../../components/Icon";
import { IPermission } from "../../types";
import { pretty, sentence } from "./roleUtils";

type Props = { groups: Record<string, IPermission[]>; search: string; onSearch: (value: string) => void; loading: boolean };

/** Read-only "Permissions" tab of the embedded settings view. */
export default function PermissionCatalog({ groups, search, onSearch, loading }: Props) {
    const catalogQuery = search.trim().toLowerCase();
    const catalog = Object.entries(groups)
        .map(([group, items]) => [group, pretty(group).toLowerCase().includes(catalogQuery) ? items : items.filter(permission => permission.name.toLowerCase().includes(catalogQuery))] as const)
        .filter(([, items]) => items.length);

    return <>
        <div className="set-head">
            <div><h2>Permissions</h2><p>Available access rules grouped by module</p></div>
            <div className="table-search set-head-search">
                <Icon name="search" size={16}/>
                <input value={search} onChange={e => onSearch(e.target.value)} placeholder="Search permissions" aria-label="Search permissions"/>
            </div>
        </div>
        <div className="set-catalog">
            {catalog.map(([group, items]) => <section key={group}>
                <h3><Icon name="roles" size={15}/>{pretty(group)}</h3>
                <div>{items.map(permission => <p key={permission.id}><Icon name="check" size={10}/>{sentence(permission.name)}</p>)}</div>
            </section>)}
            {!catalog.length && <p className="set-empty">{loading ? "Loading permissions…" : "No permissions match your search."}</p>}
        </div>
    </>;
}
