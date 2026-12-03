import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Icon from "../../components/Icon";
import DeleteDialog from "../../components/DeleteDialog";
import PageHead from "../../components/PageHead";
import ModuleTabs from "../../components/ModuleTabs";
import FilterBar from "../../components/FilterBar";
import DataTable, { sheetFromColumns } from "../../components/DataTable";
import { ExportFormat, exportSheet } from "../../lib/spreadsheet";
import { CollectionApi, collectionApi, Rec, useDb } from "../../lib/schoolData";
import type { Db, EntityConfig } from "../../lib/entities";
import RecordDetails from "../RecordDetails";
import { useEntityChoices } from "./useEntityChoices";
import { useEntityColumns } from "./columns";
import { useEntityFilters } from "./useEntityFilters";
import { useEntityForm } from "./useEntityForm";
import { useEntityDelete } from "./useEntityDelete";
import EntityFormModal from "./EntityFormModal";
import EntityImportModal from "./EntityImportModal";
import EntityBulkStatus from "./EntityBulkStatus";
import { usePermission } from "../../hooks/usePermission";
import { TAB_VIEW_PERMISSIONS } from "../../lib/entityConfigs/groups";
import Unauthorized from "../Unauthorized";
import { useSetting } from "../../lib/remote";
import { useT } from "../../lib/i18n";
import { expenseCategoryName, expenseRemaining } from "../../lib/entityConfigs/helpers";
import { methodForAccount } from "../../lib/stores/money";
import { money } from "./helpers";
import { useSelector } from "react-redux";
import type { IRootState } from "../../store";

/** Record page of one module: table, filters, add / edit form, import, delete and (optional) details. */
export default function EntityView({ config: sourceConfig }: { config: EntityConfig }) {
    const { tr } = useT();
    const [usesSchoolBus] = useSetting<boolean>("school.uses_bus", false);
    const user = useSelector((state: IRootState) => state.auth.user);
    const { hasPermission } = usePermission();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const canApproveLeave = hasPermission("edit staff leaves");
    const config = useMemo<EntityConfig>(() => ({
        ...sourceConfig,
        fields: sourceConfig.fields
            .filter(field => !field.feature || (field.feature === "school.uses_bus" && usesSchoolBus))
            .map(field => sourceConfig.key === "leaves" && !canApproveLeave && field.key === "applicantId"
                ? { ...field, fixed: true, default: (db: Db) => {
                    const person = [...db.teachers, ...db.staff].find((item: { userId?: string }) => String(item.userId || "") === String(user?.id || ""));
                    return person?.id || "";
                }}
                : sourceConfig.key === "leaves" && !canApproveLeave && field.key === "status"
                    ? { ...field, fixed: true, options: ["Pending"], default: "Pending" }
                    : field),
    }), [sourceConfig, usesSchoolBus, canApproveLeave, user?.id]);
    const { db, version } = useDb();
    const allRows = db[config.key] as unknown as Rec[];
    // Students tab lists Active students only; non-active students are managed in Student Status.
    const rows = useMemo(
        () => (config.key === "students" ? allRows.filter(r => String(r.status || "") === "Active") : allRows),
        [allRows, config.key],
    );
    const api = collectionApi(config.key) as unknown as CollectionApi<Rec>;
    const statusField = config.fields.find(f => f.key === "status" && f.options);
    const [importOpen, setImportOpen] = useState(false);
    const [viewing, setViewing] = useState<string | null>(null);
    const viewPermission = TAB_VIEW_PERMISSIONS[config.path];
    const resource = viewPermission?.replace(/^view /, "") || "";
    const canView = !viewPermission || hasPermission(viewPermission);
    const actionPermission = (action: "create" | "edit" | "delete") => config.permissions?.[action] || (resource ? `${action} ${resource}` : "");
    const canCreate = !config.readOnly && (!actionPermission("create") || hasPermission(actionPermission("create")));
    const canEdit = !config.readOnly && (!actionPermission("edit") || hasPermission(actionPermission("edit")));
    const canDelete = !config.readOnly && (!actionPermission("delete") || hasPermission(actionPermission("delete")));

    const { choices, label } = useEntityChoices(config, db, version);
    const columns = useEntityColumns(config, db, version, choices, label, statusField);
    const { filters, setFilters, filterDefs, dateField, visible } = useEntityFilters(config, rows, choices);
    const form = useEntityForm({ config, db, rows, api, choices });
    const del = useEntityDelete({ config, db, api, viewing, setViewing });

    // A charge-row selection opens Student Payments with its student and fee already matched.
    const selectedStudentId = searchParams.get("studentId");
    const selectedFeeType = searchParams.get("feeType");
    const selectedExpenseId = searchParams.get("expenseId");
    const openExpensePayModal = (expense: Rec) => {
        const due = expenseRemaining(db, expense);
        const activeAccounts = (db.accounts || []).filter(a => a.status !== false);
        const preferred = activeAccounts.find(a => Number(a.balance ?? a.opening ?? 0) >= due)
            || activeAccounts.find(a => Number(a.balance ?? a.opening ?? 0) > 0)
            || activeAccounts[0];
        const accountId = preferred ? String(preferred.id) : "";
        form.openCreate({
            expenseId: String(expense.id),
            payee: expenseCategoryName(db, expense),
            amount: String(due > 0 ? due : Number(expense.amount || 0)),
            accountId,
            method: accountId ? methodForAccount(accountId) : "Cash",
            reference: String(expense.reference || ""),
        });
    };
    const unpaidExpenses = useMemo(
        () => config.key === "expensePayments"
            ? db.expenses.filter(expense => expense.status !== "Rejected" && expenseRemaining(db, expense) > 0.001)
            : [],
        [config.key, db, version], // eslint-disable-line react-hooks/exhaustive-deps
    );
    useEffect(() => {
        if (config.key !== "feePayments" || !canCreate || form.formOpen || !selectedStudentId || !selectedFeeType) return;
        const exists = db.studentCharges.some(charge => String(charge.studentId) === selectedStudentId
            && String(charge.feeName) === selectedFeeType && charge.status !== "Cancelled");
        if (!exists) return;
        form.openCreate({ studentId: selectedStudentId, feeType: selectedFeeType });
        setSearchParams({}, { replace: true });
    }, [canCreate, config.key, db.studentCharges, form, selectedFeeType, selectedStudentId, setSearchParams]);
    useEffect(() => {
        if (config.key !== "expensePayments" || !canCreate || form.formOpen || !selectedExpenseId) return;
        const expense = db.expenses.find(e => String(e.id) === selectedExpenseId && e.status !== "Rejected");
        if (!expense) return;
        openExpensePayModal(expense);
        setSearchParams({}, { replace: true });
    }, [canCreate, config.key, db.expenses, form, selectedExpenseId, setSearchParams]); // eslint-disable-line react-hooks/exhaustive-deps

    // exports follow the table: filters, search text, sort order and any ticked rows
    const shown = useRef<Rec[]>(visible);
    const exportAll = (format: ExportFormat) => exportSheet(
        format,
        config.title,
        sheetFromColumns(columns, shown.current),
        `${shown.current.length} of ${rows.length} records`,
    );

    const viewingRow = viewing ? rows.find(r => r.id === viewing) : null;
    const formModal = <EntityFormModal config={config} db={db} choices={choices} form={form}/>;

    if (!canView) return <Unauthorized/>;

    if (config.hasDetails && viewingRow) return <>
        <RecordDetails entity={config.key} row={viewingRow} onBack={() => setViewing(null)} onEdit={canEdit ? () => form.openEdit(viewingRow) : undefined}/>
        {formModal}
    </>;

    return <>
        <PageHead title={config.title} description={config.description} onExport={exportAll} onRefresh={() => setFilters({})}>
            {(canCreate || config.readOnly) && config.headerActions?.()}
            {canCreate && <button className="btn btn-secondary" onClick={() => setImportOpen(true)}><Icon name="upload" size={16}/> {tr("Import")}</button>}
            {canCreate && <button className="btn btn-primary" onClick={form.openCreate}><Icon name="plus" size={16}/> {tr(`Add ${config.singular}`)}</button>}
        </PageHead>
        <ModuleTabs group={config.group}/>
        {config.key === "expensePayments" && unpaidExpenses.length > 0 && canCreate && (
            <section className="panel expense-pending-bar" aria-label={tr("Pending Expense Charges")}>
                <div className="expense-pending-head">
                    <Icon name="wallet" size={16}/>
                    <b>{tr("Pending Expense Charges")}</b>
                    <span className="muted">
                        ({unpaidExpenses.length} · {money(unpaidExpenses.reduce((sum, e) => sum + expenseRemaining(db, e), 0))})
                    </span>
                </div>
                <div className="expense-pending-list">
                    {unpaidExpenses.map(expense => {
                        const due = expenseRemaining(db, expense);
                        return <button key={expense.id} type="button" className="expense-pending-chip" onClick={() => openExpensePayModal(expense)}>
                            <span>{expenseCategoryName(db, expense)} · {expense.id}</span>
                            <b>{money(due)}</b>
                            <span className="expense-pay-cta"><Icon name="money" size={13}/> {tr("Pay Expense")}</span>
                        </button>;
                    })}
                </div>
            </section>
        )}
        <DataTable
            rows={visible}
            columns={columns}
            title={config.title}
            searchPlaceholder="Search"
            viewRef={shown}
            filters={<FilterBar filters={filterDefs} values={filters} onChange={setFilters} dateLabel={dateField?.label}/>}
            actions={row => <>
                {config.key === "expenses" && row.status !== "Rejected" && expenseRemaining(db, row) > 0.001 && hasPermission("create expense payments") && (
                    <button title={tr("Pay Expense")} onClick={() => navigate(`/expenses/payments?expenseId=${encodeURIComponent(String(row.id))}`)}><Icon name="money" size={14}/></button>
                )}
                {config.hasDetails && <button title={tr("View")} onClick={() => setViewing(row.id)}><Icon name="eye" size={14}/></button>}
                {canEdit && <button title={tr("Edit")} onClick={() => form.openEdit(row)}><Icon name="edit" size={14}/></button>}
                {canDelete && <button className="danger" title={tr("Delete")} onClick={() => del.setDeleting([row])}><Icon name="delete" size={14}/></button>}
            </>}
            bulkActions={(selected, clear) => <>
                {canEdit && statusField && <EntityBulkStatus statusField={statusField} api={api} selected={selected} clear={clear}/>}
            </>}
        />
        {formModal}
        {canCreate && <EntityImportModal
            open={importOpen}
            onClose={() => setImportOpen(false)}
            config={config}
            db={db}
            rows={rows}
            api={api}
            choices={choices}
            label={label}
            formFields={form.formFields}
            buildRow={form.buildRow}
            newId={form.newId}/>}
        {canDelete && <DeleteDialog
            open={!!del.deleting}
            onClose={() => del.setDeleting(null)}
            title={`Delete ${config.singular}`}
            blocked={del.guard}
            message={`Are you sure you want to delete this record? ${del.note}`}
            onDelete={del.confirmDelete}/>}
    </>;
}
