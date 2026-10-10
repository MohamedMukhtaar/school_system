import Modal from "../../components/Modal";
import { IRole } from "../../types";
import { UserFormState } from "./useUserForm";

/** Add / edit user modal. */
export default function UserFormModal({ state, roles }: { state: UserFormState; roles?: IRole[] }) {
    const { modalOpen, closeModal, editing, save, formDirty, form, update, submit, uploadImage } = state;

    return <Modal open={modalOpen} onClose={closeModal} title={editing ? "Edit User" : "Add User"} footer={<>
        <button className="btn btn-cancel" onClick={closeModal}>Cancel</button>
        <button className="btn btn-primary" form="user-form" disabled={save.isPending || !formDirty}>{save.isPending ? "Saving..." : editing ? "Save Changes" : "Add User"}</button>
    </>}>
        <form id="user-form" className="form-grid clean-form" onSubmit={submit}>
            <div className="image-upload-row full">
                <div className="image-placeholder">{form.profile_image ? <img src={form.profile_image} alt="User preview"/> : <><span>+</span>Add Image</>}</div>
                <div>
                    <label className="upload-button">Upload Image<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={uploadImage}/></label>
                    {form.profile_image && <button type="button" className="text-button" onClick={() => update("profile_image", "")}>Remove</button>}
                    <p>JPEG, PNG or WebP up to 2 MB</p>
                </div>
            </div>
            <label className="field full"><span>Full Name <i>*</i></span><input required value={form.name} onChange={e => update("name", e.target.value)}/></label>
            <label className="field full"><span>Email <i>*</i></span><input required type="email" value={form.email} onChange={e => update("email", e.target.value)}/></label>
            <label className="field"><span>Phone</span><input value={form.phone} onChange={e => update("phone", e.target.value)}/></label>
            <label className="field">
                <span>Role <i>*</i></span>
                <select required value={form.role_id} onChange={e => update("role_id", e.target.value)}>
                    <option value="">Select</option>
                    {roles?.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}
                </select>
            </label>
            <label className="field full">
                <span>Status</span>
                <select value={form.status} onChange={e => update("status", e.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select>
            </label>
            <label className="field">
                <span>Password {!editing && <i>*</i>}</span>
                <input required={!editing} minLength={8} type="password" value={form.password} onChange={e => update("password", e.target.value)}/>
            </label>
            <label className="field">
                <span>Confirm Password {!editing && <i>*</i>}</span>
                <input required={!editing} type="password" value={form.password_confirmation} onChange={e => update("password_confirmation", e.target.value)}/>
            </label>
        </form>
    </Modal>;
}
