import { useMemo, useState } from "react";
import DatePicker from "../../components/DatePicker";
import SearchSelect from "../../components/SearchSelect";
import { useDb } from "../../lib/schoolData";
import { feeItemsFor, priceFor, usePricing } from "../../lib/pricing";
import { SettingsHead, money, todayIso } from "../settings/settingsKit";

/** Fee calculator: what one student pays per fee on a given date. */
export default function CalculatorTab() {
    const pricing = usePricing();
    const { db } = useDb();
    const [studentId, setStudentId] = useState("");
    const [on, setOn] = useState(todayIso());
    const choices = useMemo(() => db.students.filter(s => s.status === "Active").map(s => ({
        value: s.id,
        label: s.name,
        hint: `${s.id} · ${db.classes.find(c => c.id === s.classId)?.name || s.classId}`,
    })), [db.students, db.classes]);
    const quotes = studentId ? feeItemsFor(studentId).map(f => priceFor(studentId, f.name, on, pricing)!).filter(Boolean) : [];
    const sum = (key: "base" | "discount" | "tax" | "total") => quotes.reduce((total, q) => total + q[key], 0);
    return <>
        <SettingsHead title="Fee Calculator" subtitle=""/>
        <section className="set-card">
            <div className="set-card-body pe-calc-pick">
                <div className="field">
                    <span>Student</span>
                    <SearchSelect value={studentId} onChange={setStudentId} choices={choices} placeholder="Select student"/>
                </div>
                <div className="field">
                    <span>Date</span>
                    <DatePicker value={on} onChange={setOn} ariaLabel="Date"/>
                </div>
            </div>
        </section>
        {studentId && <section className="panel template-datatable pe-calc">
            <div className="table-wrap">
                <table>
                    <thead>
                        <tr><th>Fee</th><th>Frequency</th><th>Base</th><th>Discount</th><th>Tax</th><th>Total</th></tr>
                    </thead>
                    <tbody>
                        {quotes.map(q => <tr key={q.fee}>
                            <td><b className="text-title">{q.fee}</b></td>
                            <td>{q.frequency}</td>
                            <td>{money(q.base)}</td>
                            <td>{q.discount ? `− ${money(q.discount)}` : "—"}</td>
                            <td>{q.tax ? money(q.tax) : "—"}</td>
                            <td><b className="text-title">{money(q.total)}</b></td>
                        </tr>)}
                        {!quotes.length && <tr><td colSpan={6} className="dt-empty"><b>No fees set for this student's level.</b></td></tr>}
                    </tbody>
                    {quotes.length > 0 && <tfoot>
                        <tr className="set-total">
                            <td colSpan={2}>Total</td>
                            <td>{money(sum("base"))}</td>
                            <td>− {money(sum("discount"))}</td>
                            <td>{money(sum("tax"))}</td>
                            <td>{money(sum("total"))}</td>
                        </tr>
                    </tfoot>}
                </table>
            </div>
        </section>}
    </>;
}
