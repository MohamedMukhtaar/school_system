import { Column } from "../../components/DataTable";
import { Rec } from "../../lib/schoolData";
import { periodLabel } from "../../lib/studentAccount";
import { money, net } from "./helpers";

export const chargeColumns = (studentName: (id: string) => string, className: (studentId: string) => string, remainingBalance: (charge: Rec) => number): Column<Rec>[] => [
    { key: "id", header: "Reference" },
    { key: "date", header: "Date" },
    {
        key: "student",
        header: "Student",
        value: r => studentName(String(r.studentId)),
        render: r => <b className="text-title">{studentName(String(r.studentId))}</b>,
    },
    { key: "class", header: "Class", value: r => className(String(r.studentId)) },
    { key: "feeName", header: "Fee" },
    { key: "period", header: "Period", value: r => periodLabel(String(r.period || "")) },
    { key: "amount", header: "Amount", align: "right", value: r => Number(r.amount), render: r => money(Number(r.amount)) },
    {
        key: "discount",
        header: "Discount",
        align: "right",
        value: r => Number(r.discount || 0),
        render: r => Number(r.discount) ? `− ${money(Number(r.discount))}` : "—",
    },
    { key: "net", header: "Net", align: "right", value: r => net(r), render: r => <b>{money(net(r))}</b> },
    { key: "balance", header: "Remaining", align: "right", value: r => remainingBalance(r), render: r => <b>{money(remainingBalance(r))}</b> },
    { key: "status", header: "Status" },
    { key: "createdBy", header: "By", value: r => String(r.createdBy || "System") },
];
