import { useMemo } from "react";
import { ACADEMIC_YEAR } from "../../lib/schoolData";
import { priceFor } from "../../lib/pricing";
import { ChargeForm, chargeLookups, Db, round } from "./helpers";

export type PlannedCharge = { studentId: string; amount: number; discount: number; tax: number; note: string };
export type ChargePlan = { charge: PlannedCharge[]; duplicate: number; noPrice: number };

/** The fee item that prices a fee for a level in the current academic year. */
export const priceItem = (db: Db, level: string, fee: string) =>
    db.feeStructure.find(f => f.level === level && f.name === fee && f.status !== "Inactive" && (!f.academicYear || f.academicYear === ACADEMIC_YEAR));

/** Who would be charged, who is skipped and why. */
export function useChargePlan(db: Db, form: ChargeForm, period: string): ChargePlan {
    return useMemo(() => {
        if (!form.fee || !period) return { charge: [] as PlannedCharge[], duplicate: 0, noPrice: 0 };
        const { levelOf } = chargeLookups(db);
        const active = db.students.filter(s => s.status === "Active");
        const targets = form.target === "all" ? active
            : form.target === "level" ? active.filter(s => levelOf(s.id) === form.level)
            : form.target === "class" ? active.filter(s => s.classId === form.classId)
            : active.filter(s => s.id === form.studentId);
        let duplicate = 0, noPrice = 0;
        const charge = targets.flatMap(s => {
            const item = priceItem(db, levelOf(s.id), form.fee);
            if (!item) { noPrice++; return []; }
            if (db.studentCharges.some(c => c.studentId === s.id && c.feeName === form.fee && c.period === period && c.status !== "Cancelled")) {
                duplicate++;
                return [];
            }
            const amount = Number(item.amount) || 0;
            // the discount and tax that apply on the charge date are fixed on the charge
            const quote = priceFor(s.id, form.fee, form.date);
            const discount = round(Math.min(amount, quote?.discount || 0));
            const tax = quote ? round(quote.total - quote.net) : 0;
            return [{ studentId: s.id, amount, discount, tax, note: quote?.discounts.map(d => `${d.award.type} (${d.award.id})`).join(", ") || "" }];
        });
        return { charge, duplicate, noPrice };
    }, [form, period, db.students, db.classes, db.feeStructure, db.studentCharges]); // eslint-disable-line react-hooks/exhaustive-deps
}
