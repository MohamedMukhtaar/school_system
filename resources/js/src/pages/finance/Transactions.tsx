import { useRef, useState } from "react";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import DataTable, { Column, sheetFromColumns } from "../../components/DataTable";
import { useDb } from "../../lib/schoolData";
import { accounts, incomes, transfers } from "../../lib/stores/money";
import { exportSheet, ExportFormat } from "../../lib/spreadsheet";
import { money } from "../settings/settingsKit";

/** Read-only list of every finance transaction in the system, with its reference. */
type Tx = { id: string; ref: string; date: string; type: string; description: string; amount: number; account: string };

export default function Transactions() {
    const { db } = useDb();
    const transfersRows = transfers.rows || [];
    const incomesRows = incomes.rows || [];
    const accountsRows = accounts.rows || [];
    const studentName = (id: string) => db.students.find(s => s.id === id)?.name || id;
    const accountName = (id: string) => {
        const a = accountsRows.find(x => String(x.id) === String(id));
        return a ? `${a.institution || "Account"} – ${a.number || a.id}` : (id ? String(id) : "—");
    };

    const rows: Tx[] = [];
    db.studentCharges
        .filter(c => c.status !== "Cancelled")
        .forEach(c => rows.push({
            id: String(c.id),
            ref: String(c.id),
            date: String(c.date || ""),
            type: "Student Charge",
            description: `${studentName(String(c.studentId))} – ${c.feeName}`,
            amount: Number(c.amount) - Number(c.discount || 0) + Number(c.tax || 0),
            account: "Accounts Receivable",
        }));
    db.feePayments
        .filter(p => p.status !== "Cancelled")
        .forEach(p => rows.push({
            id: String(p.id),
            ref: String(p.id),
            date: String(p.date || ""),
            type: "Student Payment",
            description: `${studentName(String(p.studentId))} – ${p.feeType}`,
            amount: Number(p.amount),
            account: p.accountId ? accountName(String(p.accountId)) : "—",
        }));
    db.expenses
        .filter(e => e.status === "Approved")
        .forEach(e => rows.push({
            id: String(e.id),
            ref: String(e.id),
            date: String(e.date || ""),
            type: "Expense",
            description: String(e.title || e.id),
            amount: -Number(e.amount),
            account: "Accounts Payable",
        }));
    db.expensePayments
        .filter(p => p.status !== "Pending")
        .forEach(p => rows.push({
            id: String(p.id),
            ref: String(p.id),
            date: String(p.date || ""),
            type: "Expense Payment",
            description: String(p.payee || p.id),
            amount: -Number(p.amount),
            account: accountName(String(p.accountId || "")),
        }));
    db.payroll.forEach(p => rows.push({
        id: String(p.id),
        ref: String(p.id),
        date: `${String(p.period || "").slice(0, 7)}-01`,
        type: "Payroll",
        description: `${p.period} – ${String(p.employeeId || "")}`,
        amount: -(Number(p.basic) + Number(p.allowances || 0) - Number(p.deductions || 0)),
        account: p.accountId ? accountName(String(p.accountId)) : "—",
    }));
    incomesRows.forEach((i: any) => rows.push({
        id: String(i.id),
        ref: String(i.ref || i.id),
        date: String(i.date || ""),
        type: "Other Income",
        description: String(i.description || i.category || "Income"),
        amount: Number(i.amount),
        account: i.accountId ? accountName(String(i.accountId)) : "—",
    }));
    transfersRows.forEach((t: any) => rows.push({
        id: String(t.id),
        ref: String(t.ref || t.id),
        date: String(t.date || ""),
        type: "Transfer",
        description: String(t.note || "Account transfer"),
        amount: 0,
        account: `${t.fromId || ""} → ${t.toId || ""}`,
    }));
    accountsRows.forEach((a: any) => rows.push({
        id: `OPEN-${a.id}`,
        ref: `ACC-${a.id}`,
        date: String(a.createdAt || ""),
        type: "Opening Balance",
        description: String(a.institution || a.number || "Account"),
        amount: Number(a.opening || 0),
        account: `${a.institution || "Account"} – ${a.number || a.id}`,
    }));

    rows.sort((a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref));

    const shown = useRef<Tx[]>(rows);
    const exportAll = (format: ExportFormat) => exportSheet(format, "Transactions", sheetFromColumns(columns, shown.current));

    const columns: Column<Tx>[] = [
        { key: "ref", header: "Reference", render: r => <b>{r.ref}</b> },
        { key: "date", header: "Date" },
        { key: "type", header: "Type" },
        { key: "description", header: "Description" },
        { key: "amount", header: "Amount", align: "right", value: r => r.amount, render: r => money(r.amount) },
        { key: "account", header: "Account" },
    ];

    return <>
        <PageHead title="Transactions" description="Read-only list of every finance transaction, with its reference." onExport={exportAll}>
        </PageHead>
        <ModuleTabs group="finance"/>
        <DataTable rows={rows} columns={columns} title="Transactions" viewRef={shown} selectable={false} searchPlaceholder="Search reference, type or description"/>
    </>;
}