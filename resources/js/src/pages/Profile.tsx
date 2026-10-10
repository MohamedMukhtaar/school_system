import { ChangeEvent, FormEvent, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import Icon from "../components/Icon";
import { authService } from "../services/auth";
import type { IRootState } from "../store";
import { updateUser } from "../store/authSlice";
import { apiError } from "../lib/remote";

export default function Profile() {
    const user = useSelector((state: IRootState) => state.auth.user);
    const dispatch = useDispatch();
    const fileInput = useRef<HTMLInputElement>(null);
    const [name, setName] = useState(user?.name || "");
    const [phone, setPhone] = useState(user?.phone || "");
    const [address, setAddress] = useState(user?.address || "");
    const [busy, setBusy] = useState(false);

    if (!user) return null;

    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (!name.trim()) return void toast.error("Name is required");
        setBusy(true);
        try {
            const response = await authService.updateProfile({ name: name.trim(), phone: phone.trim(), address: address.trim() });
            dispatch(updateUser({ ...user, ...response.data.user, email: user.email, username: user.username }));
            toast.success("Profile updated");
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    const uploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) return void toast.error("Choose an image file");
        if (file.size > 2 * 1024 * 1024) return void toast.error("Image must be 2 MB or smaller");
        setBusy(true);
        try {
            const response = await authService.updateProfilePicture(file);
            dispatch(updateUser({ ...user, profile_image: response.data.profile_image }));
            toast.success("Profile picture updated");
        } catch (error) { toast.error(apiError(error)); }
        finally { setBusy(false); }
    };

    return <div className="profile-page clean-form">
        <div className="page-header"><div><div className="breadcrumb">Account › <b>My Profile</b></div><h1>My Profile</h1><p>Update your personal information and profile picture.</p></div></div>
        <form className="panel profile-editor" onSubmit={save}>
            <div className="profile-photo-editor">
                <img src={user.profile_image || "/assets/img/profiles/avatar-01.jpg"} alt={user.name}/>
                <div><b>Profile Picture</b><p>PNG or JPG, maximum 2 MB.</p><button type="button" className="btn btn-light" disabled={busy} onClick={() => fileInput.current?.click()}><Icon name="upload" size={15}/> Change Picture</button></div>
                <input ref={fileInput} hidden type="file" accept="image/*" onChange={uploadPhoto}/>
            </div>
            <div className="form-grid profile-fields">
                <label className="field"><span>Full Name *</span><input required value={name} onChange={e => setName(e.target.value)}/></label>
                <label className="field"><span>Username</span><input disabled value={user.username || "Not assigned"}/><small>Username cannot be changed.</small></label>
                <label className="field"><span>Email</span><input disabled value={user.email}/><small>Email cannot be changed.</small></label>
                <label className="field"><span>Phone</span><input value={phone} onChange={e => setPhone(e.target.value)}/></label>
                <label className="field full"><span>Address</span><textarea rows={4} value={address} onChange={e => setAddress(e.target.value)}/></label>
            </div>
            <div className="profile-editor-actions"><button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save Changes"}</button></div>
        </form>
    </div>;
}
