import { useEffect, useState } from "react";
import { useT } from "../lib/i18n";
import Modal from "./Modal";

export const MIN_DELETE_REASON = 20;

type Props = {
    open: boolean;
    /** e.g. "Delete Student" */
    title: string;
    /** Confirmation question shown in the first step. */
    message: string;
    /** When set, deleting is not allowed and this explanation is shown instead. */
    blocked?: string | null;
    pending?: boolean;
    onClose: () => void;
    onDelete: (reason: string) => void;
};

/** Two-step delete: confirm first, then require a written reason of at least 20 characters. */
export default function DeleteDialog({ open, title, message, blocked, pending, onClose, onDelete }: Props) {
    const { tr } = useT();
    const [step, setStep] = useState<"confirm" | "reason">("confirm");
    const [reason, setReason] = useState("");
    useEffect(() => { if (open) { setStep("confirm"); setReason(""); } }, [open]);

    const length = reason.trim().length;
    const valid = length >= MIN_DELETE_REASON;

    if (step === "confirm" || blocked) return <Modal variant="confirm" open={open} onClose={onClose} title={tr(title)} subtitle={blocked ? tr(blocked) : tr(message)}
        footer={<><button className="btn btn-cancel" onClick={onClose}>{blocked ? tr("Close") : tr("Cancel")}</button>{!blocked && <button className="btn btn-delete-confirm" onClick={() => setStep("reason")}>{tr("Yes Delete")}</button>}</>}><></></Modal>;

    return <Modal open={open} onClose={onClose} title={tr("Reason for Deleting")} subtitle={tr("This is saved with the deleted record.")}
        footer={<><button className="btn btn-cancel" onClick={onClose}>{tr("Cancel")}</button><button className="btn btn-delete-confirm" disabled={!valid || pending} onClick={() => onDelete(reason.trim())}>{pending ? tr("Deleting…") : tr("Delete")}</button></>}>
        <label className="field delete-reason">
            <span>{tr("Reason")} <i>*</i></span>
            <textarea rows={4} autoFocus value={reason} onChange={event => setReason(event.target.value)} placeholder={tr("Explain why this record is being deleted")} aria-describedby="delete-reason-count"/>
            <small id="delete-reason-count" className={`reason-count ${valid ? "ok" : ""}`} aria-live="polite">
                <b>{length}</b> / {MIN_DELETE_REASON}
            </small>
        </label>
    </Modal>;
}
