import Icon from "../../components/Icon";
import { rowCheckProps } from "../../lib/selectAll";
import { IUser } from "../../types";

type Props = {
    user: IUser;
    index: number;
    accessStatus: string;
    canEdit: boolean;
    canDelete: boolean;
    onReset: (user: IUser) => void;
    onToggleLock: (user: IUser) => void;
    onEdit: (user: IUser) => void;
    onDelete: (user: IUser) => void;
};

export default function UserRow({ user, index, accessStatus, canEdit, canDelete, onReset, onToggleLock, onEdit, onDelete }: Props) {
    const active = accessStatus === "active";
    const statusLabel = accessStatus === "suspended" ? "Suspended" : active ? "Active" : "Inactive";
    return <tr>
        <td><input type="checkbox" {...rowCheckProps}/></td>
        <td>
            <div className="user-cell">
                <img className="table-avatar" src={user.profile_image || `/assets/img/profiles/avatar-0${(index % 6) + 1}.jpg`} alt=""/>
                <b>{user.name}</b>
            </div>
        </td>
        <td>{user.phone || "—"}</td>
        <td><div className="user-login"><b>{user.username ? `@${user.username}` : user.email}</b>{user.username && <small>{user.email}</small>}</div></td>
        <td>{user.roles?.[0]?.name || "No Role"}</td>
        <td><span className={`status-pill ${active ? "" : "inactive"}`}><i/> {statusLabel}</span></td>
        <td>
            <div className="row-actions">
                {canEdit && <button onClick={() => onReset(user)} title="Reset Password"><Icon name="key" size={15}/></button>}
                {canEdit && <button className={active ? "danger" : ""} onClick={() => onToggleLock(user)} title={active ? "Lock / Deactivate" : "Unlock / Activate"}><Icon name={active ? "lock" : "unlock"} size={15}/></button>}
                {canEdit && <button onClick={() => onEdit(user)} title="Edit"><Icon name="edit" size={15}/></button>}
                {canDelete && <button className="danger" onClick={() => onDelete(user)} title="Delete"><Icon name="delete" size={15}/></button>}
            </div>
        </td>
    </tr>;
}
