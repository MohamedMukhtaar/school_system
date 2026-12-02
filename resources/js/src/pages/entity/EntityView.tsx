import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
import { useSelector } from "react-redux";
import type { IRootState } from "../../store";

/** Record page of one module: table, filters, add / edit form, import, delete and (optional) details. */
export default function EntityView({ config: sourceConfig }: { config: EntityConfig }) {
    const [usesSchoolBus] = useSetting<boolean>("school.uses_bus", false);
    const user = useSelector((state: IRootState) => state.auth.user);
    const { hasPermission } = usePermission();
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
    const rows = db[config.key] as unknown as Rec[];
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
    useEffect(() => {
        if (config.key !== "feePayments" || !canCreate || form.formOpen || !selectedStudentId || !selectedFeeType) return;
        const exists = db.studentCharges.some(charge => String(charge.studentId) === selectedStudentId
            && String(charge.feeName) === selectedFeeType && charge.status !== "Cancelled");
        if (!exists) return;
        form.openCreate({ studentId: selectedStudentId, feeType: selectedFeeType });
        setSearchParams({}, { replace: true });
    }, [canCreate, config.key, db.studentCharges, form, selectedFeeType, selectedStudentId, setSearchParams]);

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
            {canCreate && <button className="btn btn-secondary" onClick={() => setImportOpen(true)}><Icon name="upload" size={16}/> Import</button>}
            {canCreate && <button className="btn btn-primary" onClick={form.openCreate}><Icon name="plus" size={16}/> Add {config.singular}</button>}
        </PageHead>
        <ModuleTabs group={config.group}/>
        <DataTable
            rows={visible}
            columns={columns}
            title={config.title}
            searchPlaceholder="Search"
            viewRef={shown}
            filters={<FilterBar filters={filterDefs} values={filters} onChange={setFilters} dateLabel={dateField?.label}/>}
            actions={row => <>
                {config.hasDetails && <button title="View" onClick={() => setViewing(row.id)}><Icon name="eye" size={14}/></button>}
                {canEdit && <button title="Edit" onClick={() => form.openEdit(row)}><Icon name="edit" size={14}/></button>}
                {canDelete && <button className="danger" title="Delete" onClick={() => del.setDeleting([row])}><Icon name="delete" size={14}/></button>}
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
