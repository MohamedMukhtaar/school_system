import { useMemo } from "react";
import { studentStatement } from "../../lib/studentAccount";
import { buildLedger, totalsByAccount, inRange, AR } from "../../lib/ledger";
import { Student, useCollection } from "../../lib/schoolData";
import { FilterKey } from "./types";

export function useReportData() {
    const [students] = useCollection("students");
    const [teachers] = useCollection("teachers");
    const [classes] = useCollection("classes");
    const [exams] = useCollection("exams");
    const [results] = useCollection("results");
    const [grades] = useCollection("grades");
    const [timetable] = useCollection("timetable");
    const [attendance] = useCollection("attendance");
    const [feePayments] = useCollection("feePayments");
    const [subjectRows] = useCollection("subjects");
    const subjects = subjectRows.filter(s => s.status !== "Inactive").map(s => String(s.name));
    const [staff] = useCollection("staff");
    const [feeStructure] = useCollection("feeStructure");
    const [studentCharges] = useCollection("studentCharges");
    const [payroll] = useCollection("payroll");
    const [expenses] = useCollection("expenses");
    const [expenseCharges] = useCollection("expenseCharges");
    const [expensePayments] = useCollection("expensePayments");
    const className = (id: string) => classes.find(c => c.id === id)?.name || id;
    const teacherName = (id: string) => teachers.find(t => t.id === id)?.name || "Unassigned";
    const employees = useMemo(
        () => [
            ...teachers.map(t => ({
                id: t.id,
                name: t.name,
                kind: "Teacher",
                role: `Teacher – ${t.subject}`,
                phone: t.phone,
                email: t.email,
                joinDate: t.joinDate,
                status: t.status,
            })),
            ...staff.map(s => ({
                id: String(s.id),
                name: String(s.name),
                kind: "Staff",
                role: String(s.designation || "Staff"),
                phone: String(s.phone || ""),
                email: String(s.email || ""),
                joinDate: String(s.joinDate || ""),
                status: String(s.status || "Active"),
            })),
        ],
        [teachers, staff],
    );
    const employeeName = (id: string) => employees.find(e => e.id === id)?.name || id;
    // payroll entries dated at the end of their month, filtered by the report's date range
    const payrollLines = useMemo(
        () =>
            payroll.map(p => {
                const e = employees.find(x => x.id === p.employeeId);
                const [y, m] = String(p.period).split("-").map(Number);
                const basic = Number(p.basic) || 0,
                    allowances = Number(p.allowances) || 0,
                    deductions = Number(p.deductions) || 0;
                return {
                    id: String(p.id),
                    employeeId: String(p.employeeId),
                    name: e?.name || String(p.employeeId),
                    role: e?.role || "",
                    kind: e?.kind || "Staff",
                    period: String(p.period),
                    date: y && m ? new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) : String(p.period),
                    basic,
                    allowances,
                    deductions,
                    net: basic + allowances - deductions,
                    method: String(p.method || ""),
                    status: String(p.status || ""),
                };
            }),
        [payroll, employees],
    );
    const payrollIn = (f: Record<FilterKey, string>) => payrollLines.filter(l => inRange(l.date, f.from, f.to));
    const ledger = useMemo(
        () =>
            buildLedger({
                students,
                classes,
                feeStructure,
                studentCharges,
                feePayments,
                expenses,
                expenseCharges,
                expensePayments,
                payroll,
                employeeName,
            }),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [
            students,
            classes,
            feeStructure,
            studentCharges,
            feePayments,
            expenses,
            expenseCharges,
            expensePayments,
            payroll,
            employees,
        ],
    );
    const accountNames = useMemo(() => totalsByAccount(ledger).map(t => t.account), [ledger]);
    const statement = (s: Student) => studentStatement(s, { classes, feeStructure, studentCharges, feePayments });
    const defaultAccount = accountNames.find(a => a !== AR) || accountNames[0] || "";
    return {
        students,
        teachers,
        classes,
        exams,
        results,
        grades,
        timetable,
        attendance,
        feePayments,
        subjects,
        className,
        teacherName,
        employees,
        payrollIn,
        ledger,
        accountNames,
        defaultAccount,
        statement,
        expenses,
        expenseCharges,
        expensePayments,
    };
}
