import { useT } from "../lib/i18n";

const GOOD = ["active", "paid", "approved", "published", "present", "available", "returned", "completed", "sent", "pass", "promoted", "balanced", "cleared"];
const BAD = ["inactive", "rejected", "overdue", "absent", "cancelled", "expired", "fail", "closed", "unavailable", "overloaded", "high"];
const INFO = ["upcoming", "scheduled", "issued", "transferred", "excused", "on leave", "graduated"];

export const statusTone = (value: string) => {
    const v = value.toLowerCase();
    return GOOD.includes(v) ? "success" : BAD.includes(v) ? "danger" : INFO.includes(v) ? "info" : "warning";
};

/** DreamPOS status badge: solid colour with a leading dot. */
export default function StatusBadge({ value }: { value: string }) {
    const { tr } = useT();
    return <span className={`badge badge-${statusTone(value)} badge-xs status-badge`}><i/>{tr(value)}</span>;
}
