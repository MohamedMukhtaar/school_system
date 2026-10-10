import { ReactNode } from "react";
import Icon from "../../components/Icon";
import { selectAllProps } from "../../lib/selectAll";
import { IUser } from "../../types";
import UserRow from "./UserRow";

type Props = {
    records: IUser[];
    isLoading: boolean;
    isError: boolean;
    page: number;
    lastPage: number;
    lockedUsers: Set<number>;
    canEdit: boolean;
    canDelete: boolean;
    search: string;
    onSearchChange: (value: string) => void;
    onSearch: (query: string) => void;
    onPage: (page: number) => void;
    onReset: (user: IUser) => void;
    onToggleLock: (user: IUser) => void;
    onEdit: (user: IUser) => void;
    onDelete: (user: IUser) => void;
};

const stateRow = (content: ReactNode) => <tr><td colSpan={7}>{content}</td></tr>;

/** Server-paginated users table with search toolbar and pager. */
export default function UsersTable({ records, isLoading, isError, page, lastPage, lockedUsers, canEdit, canDelete, search, onSearchChange, onSearch, onPage, ...actions }: Props) {
    return <section className="panel template-datatable">
        <div className="panel-toolbar">
            <form className="table-search" onSubmit={e => { e.preventDefault(); onSearch(search); }}>
                <Icon name="search" size={18}/>
                <input value={search} onChange={e => onSearchChange(e.target.value)} placeholder="Search"/>
            </form>
            <div className="table-tools"><select><option>Status</option><option>Active</option><option>Inactive</option></select></div>
        </div>
        <div className="table-wrap"><table>
            <thead><tr><th><input type="checkbox" {...selectAllProps}/></th><th>User Name</th><th>Phone</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
            <tbody>
                {isLoading ? stateRow(<div className="table-state"><span className="spinner"/>Loading users...</div>)
                    : isError ? stateRow(<div className="table-state error">Unable to load users. Check the API connection.</div>)
                    : records.length === 0 ? stateRow(<div className="table-state">No users found.</div>)
                    : records.map((user, index) => <UserRow key={user.id} user={user} index={index}
                        locked={lockedUsers.has(user.id) || user.status === "inactive"}
                        canEdit={canEdit} canDelete={canDelete} {...actions}/>)}
            </tbody>
        </table></div>
        <div className="datatable-footer">
            <div>Row Per Page <select><option>10</option><option>25</option></select> Entries</div>
            <div className="circle-pagination">
                <button disabled={page <= 1} onClick={() => onPage(page - 1)}>‹</button>
                <b>{page}</b>
                <button disabled={page >= lastPage} onClick={() => onPage(page + 1)}>›</button>
            </div>
        </div>
    </section>;
}
