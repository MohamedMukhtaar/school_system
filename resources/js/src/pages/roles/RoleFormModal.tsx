import Modal from "../../components/Modal";
import { IPermission } from "../../types";
import { isAdmin, pretty } from "./roleUtils";
import { RoleFormState } from "./useRoleForm";

type Props = { form: RoleFormState; permissions?: IPermission[]; groups: Record<string, IPermission[]> };

/** Create / edit role modal: role name plus grouped permission checkboxes. */
export default function RoleFormModal({ form, permissions, groups }: Props) {
    const { modalOpen, close, editing, save, roleDirty, name, setName, selected, setSelected, toggle, submit } = form;
    const allSelected = selected.length === permissions?.length;

    return <Modal open={modalOpen} onClose={close} title={editing ? "Edit Role" : "Create Role"} size="wide" footer={<>
        <button className="btn btn-cancel" onClick={close}>Cancel</button>
        <button className="btn btn-primary" form="role-form" disabled={save.isPending || !roleDirty || !name.trim()}>{save.isPending ? "Saving..." : "Save Role"}</button>
    </>}>
        <form id="role-form" className="clean-form" onSubmit={submit}>
            <label className="field">
                <span>Role Name <i>*</i></span>
                <input required value={name} onChange={e => setName(e.target.value)} disabled={isAdmin(editing)}/>
            </label>
            <div className="permissions-heading">
                <div><h3>Permissions</h3><p>Select what users with this role can access.</p></div>
                <button type="button" className="text-button" onClick={() => setSelected(allSelected ? [] : (permissions || []).map(item => item.name))}>{allSelected ? "Clear all" : "Select all"}</button>
            </div>
            <div className="permission-groups">
                {Object.entries(groups).map(([group, items]) => <div className="permission-group" key={group}>
                    <h4>{pretty(group)}</h4>
                    <div>
                        {items.map(permission => <label className="check-row" key={permission.id}>
                            <input type="checkbox" checked={selected.includes(permission.name)} onChange={() => toggle(permission.name)}/>
                            <span><i/>{pretty(permission.name)}</span>
                        </label>)}
                    </div>
                </div>)}
            </div>
        </form>
    </Modal>;
}
