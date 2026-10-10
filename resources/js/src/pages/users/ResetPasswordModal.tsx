import Modal from "../../components/Modal";
import Icon from "../../components/Icon";
import { ResetPasswordState } from "./useResetPassword";

export default function ResetPasswordModal({ state }: { state: ResetPasswordState }) {
    const { resettingUser, setResettingUser, resetForm, setResetForm, showResetPassword, setShowResetPassword, confirmPasswordReset } = state;
    const close = () => setResettingUser(null);
    const toggleShow = () => setShowResetPassword(!showResetPassword);

    return <Modal open={!!resettingUser} onClose={close} title="Reset Password" subtitle={resettingUser ? `Create a new password for ${resettingUser.name}` : undefined} footer={<>
        <button className="btn btn-cancel" onClick={close}>Cancel</button>
        <button className="btn btn-primary" form="reset-password-form">Reset Password</button>
    </>}>
        <form id="reset-password-form" className="form-grid clean-form" onSubmit={confirmPasswordReset}>
            <label className="field full">
                <span>New Password <i>*</i></span>
                <div className="password-field">
                    <input required minLength={8} type={showResetPassword ? "text" : "password"} value={resetForm.password} onChange={e => setResetForm({ ...resetForm, password: e.target.value })}/>
                    <button type="button" onClick={toggleShow}><Icon name="eye" size={16}/></button>
                </div>
                <small>Use at least 8 characters.</small>
            </label>
            <label className="field full">
                <span>Confirm New Password <i>*</i></span>
                <div className="password-field">
                    <input required minLength={8} type={showResetPassword ? "text" : "password"} value={resetForm.confirmation} onChange={e => setResetForm({ ...resetForm, confirmation: e.target.value })}/>
                    <button type="button" onClick={toggleShow}><Icon name="eye" size={16}/></button>
                </div>
            </label>
        </form>
    </Modal>;
}
