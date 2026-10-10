import Icon from "../../components/Icon";
import { rowCheckProps } from "../../lib/selectAll";
import { IUser } from "../../types";

type Props = {
    user: IUser;
    index: number;
    locked: boolean;
    canEdit: boolean;
    canDelete: boolean;
    onReset: (user: IUser) => void;
    onToggleLock: (user: IUser) => void;
    onEdit: (user: IUser) => void;
    onDelete: (user: IUser) => void;
};

export default function UserRow({ user, index, locked, canEdit, canDelete, onReset, onToggleLock, onEdit, onDelete }: Props) {
    return <tr>
        <td><input type="checkbox" {...rowCheckProps}/></td>
        <td>
            <div className="user-cell">
                <img className="table-avatar" src={user.profile_image || `/assets/img/profiles/avatar-0${(index % 6) + 1}.jpg`} alt=""/>
                <b>{user.name}</b>
            </div>
        </td>
        <td>{user.phone || "—"}</td>
        <td>{user.email}</td>
        <td>{user.roles?.[0]?.name || "No Role"}</td>
        <td><span className={`status-pill ${locked ? "inactive" : ""}`}><i/> {locked ? "Inactive" : "Active"}</span></td>
        <td>
            <div className="row-actions">
                <button onClick={() => onReset(user)} title="Reset Password"><Icon name="key" size={15}/></button>
                <button className={locked ? "" : "danger"} onClick={() => onToggleLock(user)} title={locked ? "Unlock / Activate" : "Lock / Deactivate"}><Icon name={locked ? "unlock" : "lock"} size={15}/></button>
                {canEdit && <button onClick={() => onEdit(user)} title="Edit"><Icon name="edit" size={15}/></button>}
                {canDelete && <button className="danger" onClick={() => onDelete(user)} title="Delete"><Icon name="delete" size={15}/></button>}
            </div>
        </td>
    </tr>;
}
