import Icon from "../../components/Icon";
import Modal from "../../components/Modal";
import Avatar from "../../components/Avatar";
import type { Collections } from "../../lib/schoolData";
import type { EntityConfig } from "../../lib/entities";
import type { ChoiceMap } from "./helpers";
import type { EntityForm } from "./useEntityForm";
import EntityFormField from "./EntityFormField";
import "./EntityFormModal.css";

type Props = {
    config: EntityConfig;
    db: Collections;
    choices: ChoiceMap;
    form: EntityForm;
};

/** Add / edit modal of a record: optional photo upload, errors and one input per form field. */
export default function EntityFormModal({ config, db, choices, form }: Props) {
    const { formOpen, editing, values, errors, busy, dirty, formFields, close, set, save, uploadPhoto } = form;
    const firstLockedKey = formFields.find(f => f.lockOnEdit)?.key;
    const change = (key: string, value: string) => {
        set(key, value);
        const clearChildren = (parent: string) => formFields.filter(field => field.dependsOn === parent).forEach(field => {
            set(field.key, "");
            clearChildren(field.key);
        });
        clearChildren(key);
    };

    const footer = <>
        <button className="btn btn-cancel" onClick={close}>Cancel</button>
        <button className="btn btn-primary" form="entity-form" disabled={!dirty || busy}>
            {busy ? "Saving…" : editing ? "Save Changes" : `Add ${config.singular}`}
        </button>
    </>;

    return <Modal open={formOpen} onClose={close} title={`${editing ? "Edit" : "Add"} ${config.singular}`} size={config.compactForm ? undefined : "wide"} footer={footer}>
        <form id="entity-form" className={`form-grid clean-form entity-form-${config.key}`} onSubmit={save} noValidate>
            {config.person && <div className="image-upload-row full">
                <div className="image-placeholder">
                    {values.photo
                        ? <img src={values.photo} alt=""/>
                        : values[config.person.nameKey]
                            ? <Avatar name={values[config.person.nameKey]} size="xl"/>
                            : <><Icon name="plus" size={18}/>Add Image</>}
                </div>
                <div>
                    <label className="upload-button">
                        Upload Image
                        <input type="file" accept="image/png,image/jpeg" hidden onChange={uploadPhoto}/>
                    </label>
                    {values.photo && <button type="button" className="text-button" onClick={() => set("photo", "")}>Remove</button>}
                    <p>JPEG, PNG up to 2 MB</p>
                </div>
            </div>}
            {errors.length > 0 && <div className="form-errors full">
                <Icon name="alert" size={16}/>
                <ul>{errors.map(e => <li key={e}>{e}</li>)}</ul>
            </div>}
            {formFields.map(field => <>
                <EntityFormField
                    key={field.key}
                    field={field}
                    value={values[field.key] ?? ""}
                    // a field can show richer choices in the form than in the table (e.g. name -- phone -- balance)
                    options={field.formChoices ? field.formChoices(db, values) : choices[field.key]}
                    tableChoices={choices[field.key]}
                    editing={!!editing}
                    firstLocked={firstLockedKey === field.key}
                    disabled={field.fixed || (!!field.dependsOn && !values[field.dependsOn])}
                    onChange={value => change(field.key, value)}/>
                {config.key === "feePayments" && !editing && field.key === "studentId" && (
                    <div className="field full fee-full-balance">
                        <button
                            type="button"
                            className="btn btn-light btn-sm"
                            onClick={() => {
                                const charged = db.studentCharges
                                    .filter(c => c.studentId === values.studentId && c.feeName === values.feeType && c.status !== "Cancelled")
                                    .reduce((a, c) => a + Number(c.amount) - Number(c.discount || 0) + Number(c.tax || 0), 0);
                                const paid = db.feePayments
                                    .filter(p => p.studentId === values.studentId && p.feeType === values.feeType && p.status !== "Cancelled" && (values.id ? p.id !== values.id : true))
                                    .reduce((a, p) => a + Number(p.amount), 0);
                                const due = Math.round((charged - paid) * 100) / 100;
                                set("amount", String(Math.max(0, due)));
                            }}>
                            Use full balance
                        </button>
                        <small className="field-hint">Fills the amount with the full outstanding balance for this student and fee, but you can still edit it.</small>
                    </div>
                )}
            </>)}        </form>
    </Modal>;
}
