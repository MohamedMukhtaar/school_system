import Modal from "../../components/Modal";
import { Rec } from "../../lib/schoolData";
import { periodLabel } from "../../lib/studentAccount";

type Props = {
    cancelling: Rec | null;
    onClose: () => void;
    reason: string;
    setReason: (reason: string) => void;
    onCancel: () => void;
    cancelProblem: (charge: Rec) => string;
    studentName: (id: string) => string;
};

/** Asks for a reason before cancelling a charge, or explains why it cannot be cancelled. */
export default function CancelChargeModal({ cancelling, onClose, reason, setReason, onCancel, cancelProblem, studentName }: Props) {
    const subtitle = cancelling
        ? `${cancelling.id} · ${studentName(String(cancelling.studentId))} · ${cancelling.feeName} ${periodLabel(String(cancelling.period || ""))}`
        : "";
    const footer = <>
        <button className="btn btn-cancel" onClick={onClose}>Keep Charge</button>
        <button className="btn btn-primary" onClick={onCancel}>Cancel Charge</button>
    </>;

    return <Modal open={!!cancelling} onClose={onClose} title="Cancel Charge" subtitle={subtitle} footer={footer}>
        {cancelling && cancelProblem(cancelling)
            ? <p className="auth-error">{cancelProblem(cancelling)}</p>
            : <label className="field">
                <span>Reason <i>*</i></span>
                <textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} placeholder="Why is this charge being cancelled?"/>
            </label>}
    </Modal>;
}
