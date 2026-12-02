import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import Avatar from "../../components/Avatar";
import type { Collections } from "../../lib/schoolData";
import type { EntityConfig } from "../../lib/entities";
import type { ChoiceMap } from "./helpers";
import type { EntityForm } from "./useEntityForm";
import EntityFormField from "./EntityFormField";
import { money } from "./helpers";
import { expenseCategoryName, expenseRemaining } from "../../lib/entityConfigs/helpers";
import { methodForAccount, paymentMethodOptions } from "../../lib/stores/money";
import { useSetting } from "../../lib/remote";
import { useT } from "../../lib/i18n";
import { remainingChargeBalance } from "../../lib/studentAccount";
import "./EntityFormModal.css";

type Props = {
    config: EntityConfig;
    db: Collections;
    choices: ChoiceMap;
    form: EntityForm;
};

type PaymentFee = { name: string; due: number };

/** Outstanding amounts by fee, including receipts created in the current browser session. */
const outstandingFees = (db: Collections, studentId: string): PaymentFee[] => {
    const charges = db.studentCharges
        .filter(charge => String(charge.studentId) === studentId && charge.status !== "Cancelled")
        .sort((left, right) => String(left.date).localeCompare(String(right.date)));
    const fees = new Map<string, number>();
    charges.forEach(charge => {
        const name = String(charge.feeName || "");
        if (!name) return;
        fees.set(name, (fees.get(name) || 0) + remainingChargeBalance(charge, db.feePayments));
    });

    return [...fees].map(([name, due]) => ({ name, due: Math.max(0, Math.round(due * 100) / 100) }))
        .filter(fee => fee.due > 0.001);
};

/** Add / edit modal of a record: optional photo upload, errors and one input per form field. */
export default function EntityFormModal({ config, db, choices, form }: Props) {
    const { tr } = useT();
    const { formOpen, editing, values, errors, busy, dirty, formFields, close, set, save, uploadPhoto } = form;
    const firstLockedKey = formFields.find(f => f.lockOnEdit)?.key;
    const isStudentPayment = config.key === "feePayments";
    const isExpensePayment = config.key === "expensePayments";
    const isNewStudentPayment = isStudentPayment && !editing;
    const [waafiConfig] = useSetting<{ enabled?: boolean; accountId?: string }>("waafi", {});
    const payableFees = isStudentPayment && values.studentId ? outstandingFees(db, values.studentId) : [];
    const selectedFee = payableFees.find(fee => fee.name === values.feeType);
    const due = selectedFee?.due || 0;
    const selectedExpense = isExpensePayment && values.expenseId ? db.expenses.find(e => e.id === values.expenseId) : undefined;
    const expenseDue = selectedExpense ? expenseRemaining(db, selectedExpense, editing ? String(editing.id) : null) : 0;
    const accountMethods = (isStudentPayment || isExpensePayment) ? paymentMethodOptions(waafiConfig) : [];
    // A cancellation must remain possible even after this receipt settled the final balance.
    const paymentNotReady = (isNewStudentPayment && !!values.studentId && (!payableFees.length || !accountMethods.length))
        || (isExpensePayment && !editing && !accountMethods.length);
    const change = (key: string, value: string) => {
        if (config.key === "students" && key === "admissionType" && value !== "Transfer") set("previousSchool", "");
        if (config.key === "students" && key === "hasDisability" && value !== "Yes") set("disabilityDetails", "");
        if (config.key === "students" && key === "parentMode" && value !== "Existing Parent") set("parentId", "");
        if (config.key === "students" && key === "addressMode" && value !== "Existing Address") set("addressId", "");
        if (isStudentPayment && key === "studentId") {
            const firstFee = outstandingFees(db, value)[0]?.name || "";
            set("studentId", value);
            set("feeType", firstFee);
            set("amount", "");
            return;
        }
        if (isStudentPayment && key === "amount" && due > 0 && value !== "" && Number(value) > due) value = String(due);
        if ((isStudentPayment || isExpensePayment) && key === "accountId") {
            set("accountId", value);
            set("method", methodForAccount(value));
            return;
        }
        if (isExpensePayment && key === "expenseId") {
            const exp = db.expenses.find(e => e.id === value);
            const cat = expenseCategoryName(db, exp);
            const prevCat = expenseCategoryName(db, selectedExpense);
            const rem = exp ? expenseRemaining(db, exp, editing ? String(editing.id) : null) : 0;
            const defaultAcct = values.accountId || choices.accountId?.[0]?.value || "";
            set("expenseId", value);
            set("amount", exp ? String(rem > 0 ? rem : Number(exp.amount || 0)) : "");
            if (exp && (!values.payee || values.payee === prevCat)) set("payee", cat);
            if (exp && !values.reference && exp.reference) set("reference", String(exp.reference));
            if (defaultAcct) {
                if (!values.accountId) set("accountId", defaultAcct);
                set("method", methodForAccount(defaultAcct));
            }
            return;
        }
        if (isExpensePayment && key === "amount" && expenseDue > 0 && value !== "" && Number(value) > expenseDue) value = String(expenseDue);
        set(key, value);
        const clearChildren = (parent: string) => formFields.filter(field => field.dependsOn === parent).forEach(field => {
            set(field.key, "");
            clearChildren(field.key);
        });
        clearChildren(key);
    };

    const footer = <>
        <button className="btn btn-cancel" onClick={close}>{tr("Cancel")}</button>
        <button className="btn btn-primary" form="entity-form" disabled={!dirty || busy || paymentNotReady}>
            {busy ? tr("Saving…") : editing ? tr("Save Changes") : tr(`Add ${config.singular}`)}
        </button>
    </>;

    return <Modal open={formOpen} onClose={close} title={tr(`${editing ? "Edit" : "Add"} ${config.singular}`)} size={config.key === "students" ? "extraWide" : config.compactForm ? undefined : "wide"} footer={footer}>
        <form id="entity-form" className={`form-grid clean-form entity-form-${config.key}`} onSubmit={save} noValidate>
            {config.person && <div className="image-upload-row full">
                <div className="image-placeholder">
                    {values.photo
                        ? <img src={values.photo} alt=""/>
                        : values[config.person.nameKey]
                            ? <Avatar name={values[config.person.nameKey]} size="xl"/>
                            : <><Icon name="plus" size={18}/>{tr("Add Image")}</>}
                </div>
                <div>
                    <label className="upload-button">
                        {tr("Upload Image")}
                        <input type="file" accept="image/png,image/jpeg" hidden onChange={uploadPhoto}/>
                    </label>
                    {values.photo && <button type="button" className="text-button" onClick={() => set("photo", "")}>{tr("Remove")}</button>}
                    <p>{tr("JPEG, PNG up to 2 MB")}</p>
                </div>
            </div>}
            {errors.length > 0 && <div className="form-errors full">
                <Icon name="alert" size={16}/>
                <ul>{errors.map(e => <li key={e}>{e}</li>)}</ul>
            </div>}
            {isNewStudentPayment && values.studentId && <div className="payment-match-note full">
                {payableFees.length
                    ? <>Selected fee balance: <b>{selectedFee ? money(selectedFee.due) : "Choose a student charge"}</b>. Enter any amount up to this balance.</>
                    : "This student has no unpaid charges to receive a payment for."}
                {!accountMethods.length && <span> Add an active Cash, Bank, or WAAFI Wallet Finance Account first.</span>}
            </div>}
            {isExpensePayment && selectedExpense && <div className="payment-match-note full">
                <>Expense charge: <b>{expenseCategoryName(db, selectedExpense)}</b> ({selectedExpense.id}) · Charged <b>{money(Number(selectedExpense.amount || 0))}</b> · Remaining due: <b>{money(expenseDue)}</b>.</>
                {!accountMethods.length && <span> Add an active Cash or Bank Finance Account first.</span>}
            </div>}
            {formFields.filter(field => !field.visibleWhen || field.visibleWhen(values)).map(field => {
                const feeOptions = payableFees.map(fee => ({ value: fee.name, label: `${fee.name} — Due ${money(fee.due)}` }));
                const isFeeField = isStudentPayment && field.key === "feeType";
                const isAmountField = isStudentPayment && field.key === "amount";
                const isExpenseAmountField = isExpensePayment && field.key === "amount";
                const isMethodField = (isStudentPayment || isExpensePayment) && field.key === "method";
                const adjustedField = isAmountField
                    ? { ...field, max: due || 0, hint: due ? `Outstanding balance: ${money(due)}. Enter an amount up to this value.` : "Choose a student with an unpaid charge first." }
                    : isExpenseAmountField && selectedExpense
                        ? { ...field, max: expenseDue || undefined, hint: `Remaining balance: ${money(expenseDue)}. Auto-filled from expense charge.` }
                        : field;
                const options = isFeeField
                    ? feeOptions
                    // a field can show richer choices in the form than in the table (e.g. name -- phone -- balance)
                    : field.formChoices ? field.formChoices(db, values) : choices[field.key];
                const disabled = field.fixed
                    || (!!field.dependsOn && !values[field.dependsOn])
                    || isFeeField
                    || isMethodField;
                return <EntityFormField
                    key={field.key}
                    field={adjustedField}
                    value={values[field.key] ?? ""}
                    options={options}
                    tableChoices={choices[field.key]}
                    editing={!!editing}
                    firstLocked={firstLockedKey === field.key}
                    disabled={disabled}
                    onChange={value => change(field.key, value)}/>;
            })}
        </form>
    </Modal>;
}
