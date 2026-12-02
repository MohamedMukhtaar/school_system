import Modal from "../../components/Modal";
import SearchSelect from "../../components/SearchSelect";
import { IRole } from "../../types";
import { UserFormState } from "./useUserForm";
import { useDb } from "../../lib/schoolData";

/** Add / edit a login. Teacher identity is always sourced from the linked staff record. */
export default function UserFormModal({ state, roles }: { state: UserFormState; roles?: IRole[] }) {
    const { modalOpen, closeModal, editing, save, formDirty, form, update, updateFields, submit, uploadImage } = state;
    const { db } = useDb();
    const selectedRole = roles?.find(role => String(role.id) === form.role_id);
    const isTeacherRole = selectedRole?.name?.toLowerCase() === "teacher";
    const selectedTeacher = db.teachers.find(item => String((item as typeof item & { apiId?: number }).apiId || item.id) === form.linked_staff_id);
    const teacherHasName = !!selectedTeacher?.name?.trim();
    const teacherHasEmail = !!selectedTeacher?.email?.trim();
    const teacherHasPhone = !!selectedTeacher?.phone?.trim();
    const teacherHasImage = !!selectedTeacher?.photo;

    const selectTeacher = (staffId: string) => {
        const teacher = db.teachers.find(item => String((item as typeof item & { apiId?: number }).apiId || item.id) === staffId);
        updateFields({
            linked_staff_id: staffId,
            name: teacher?.name || "",
            email: teacher?.email || "",
            username: "",
            phone: teacher?.phone || "",
            profile_image: teacher?.photo || "",
        });
    };

    return <Modal open={modalOpen} onClose={closeModal} title={editing ? "Edit User" : "Add User"} footer={<>
        <button className="btn btn-cancel" onClick={closeModal}>Cancel</button>
        <button className="btn btn-primary" form="user-form" disabled={save.isPending || !formDirty || !form.role_id || (isTeacherRole && !form.linked_staff_id)}>{save.isPending ? "Saving..." : editing ? "Save Changes" : "Add User"}</button>
    </>}>
        <form id="user-form" className="form-grid clean-form" onSubmit={submit}>
            <div className="field full">
                <span>Role <i>*</i></span>
                <SearchSelect value={form.role_id} onChange={role_id => updateFields({ role_id, linked_staff_id: "" })} choices={(roles || []).map(role => ({ value: String(role.id), label: role.name }))} placeholder="Select role"/>
            </div>

            {isTeacherRole && <div className="field full">
                <span>Teacher <i>*</i></span>
                <SearchSelect
                    value={form.linked_staff_id}
                    onChange={selectTeacher}
                    choices={db.teachers
                        .filter(teacher => !teacher.userId || teacher.userId === String(editing?.id || ""))
                        .map(teacher => ({
                            value: String((teacher as typeof teacher & { apiId?: number }).apiId || teacher.id),
                            label: `${teacher.name} — ${teacher.phone || "No phone"}`,
                            hint: teacher.id,
                        }))}
                    placeholder="Select teacher"
                />
                <small className="field-hint">Name, email, phone and image come from the selected teacher record.</small>
            </div>}

            <label className="field full"><span>Full Name <i>*</i></span><input required placeholder="Enter full name" disabled={isTeacherRole && teacherHasName} value={form.name} onChange={event => update("name", event.target.value)}/></label>
            <label className="field"><span>Username / Login {!isTeacherRole && <i>*</i>}</span><input required={!isTeacherRole && !form.email} disabled={isTeacherRole && !!form.username} type="text" autoComplete="username" placeholder="e.g. abshir.maxamuud" value={form.username} onChange={event => update("username", event.target.value.toLowerCase())}/><small className="field-hint">Use a username, email, or both.</small></label>
            <label className="field"><span>Email Address {isTeacherRole && <i>*</i>}</span><input required={isTeacherRole || !form.username} disabled={isTeacherRole && teacherHasEmail} type="email" autoComplete="email" placeholder="name@example.com" value={form.email} onChange={event => update("email", event.target.value)}/><small className="field-hint">A system email is generated for username-only accounts.</small></label>
            <label className="field full"><span>Phone {isTeacherRole && <i>*</i>}</span><input required={isTeacherRole} disabled={isTeacherRole && teacherHasPhone} value={form.phone} onChange={event => update("phone", event.target.value)}/></label>
            <label className="field">
                <span>Status</span>
                <select value={form.status} onChange={event => update("status", event.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option><option value="suspended">Suspended</option></select>
            </label>
            <label className="field user-image-field">
                <span>Profile Image</span>
                <span className="user-image-control">
                    <span className="user-image-preview">{form.profile_image ? <img src={form.profile_image} alt="User preview"/> : "+"}</span>
                    {(!isTeacherRole || !teacherHasImage) && <span className="user-image-button">Choose Image<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={uploadImage}/></span>}
                    {isTeacherRole && teacherHasImage && <small>Teacher image</small>}
                    {form.profile_image && (!isTeacherRole || !teacherHasImage) && <button type="button" className="text-button" onClick={() => update("profile_image", "")}>Remove</button>}
                </span>
            </label>
            <label className="field">
                <span>Password {!editing && <i>*</i>}</span>
                <input required={!editing} minLength={8} type="password" value={form.password} onChange={event => update("password", event.target.value)}/>
            </label>
            <label className="field">
                <span>Confirm Password {!editing && <i>*</i>}</span>
                <input required={!editing} type="password" value={form.password_confirmation} onChange={event => update("password_confirmation", event.target.value)}/>
            </label>
        </form>
    </Modal>;
}
