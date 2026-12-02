/* Shapes of the declarative module definitions: one field list drives the form, the datatable columns,
   filters, import and export of a record-based page (pages/EntityPage.tsx). */
import type { ReactNode } from "react";
import type { Choice } from "../../components/SearchSelect";
import type { Column } from "../../components/DataTable";
import type { CollectionKey, Collections, Rec } from "../schoolData";

export type Db = Collections;
export type Row = Rec;
export type { ReactNode };

export type Field = {
    key: string;
    label: string;
    /** Optional shorter heading used only by the datatable. */
    tableLabel?: string;
    required?: boolean;
    type?: "text" | "number" | "money" | "date" | "month" | "time" | "email" | "textarea" | "select";
    /** Fixed options for a select. */
    options?: string[];
    /** Options taken from another module (value stored, label shown). */
    choices?: (db: Db) => Choice[];
    default?: string | ((db: Db) => string);
    placeholder?: string;
    hint?: string;
    min?: number;
    max?: number;
    full?: boolean;
    /** Show in the table (default true, except textareas). */
    list?: boolean;
    /** Include in the Excel import template (default true). Virtual form-only fields opt out. */
    import?: boolean;
    /** Dropdown fields are filters automatically; set false to leave one out of the filter bar. */
    filter?: boolean;
    /** Always render as a searchable combobox (SearchSelect), regardless of option count. */
    searchable?: boolean;
    aliases?: string[];
    /** Choices shown only in the form dropdown; the table and filters keep using `choices`. */
    formChoices?: (db: Db, values: Record<string, string>) => Choice[];
    /** Parent field that must be selected first; changing it clears this field. */
    dependsOn?: string;
    /** Field appears only when the current form values meet this condition (it remains available to Excel import). */
    visibleWhen?: (values: Record<string, string>) => boolean;
    /** Current system context supplied automatically; visible in the form but not editable. */
    fixed?: boolean;
    /** Filled in by the system (e.g. a code); shown in the table but not in the form. */
    generated?: boolean;
    /** Cannot be changed once saved (shown read-only when editing), with the reason. */
    lockOnEdit?: string;
    /** Optional school feature required before this field is shown everywhere. */
    feature?: "school.uses_bus";
};

export type EntityConfig = {
    key: CollectionKey;
    path: string;
    group: string;
    /** Page title — the same words as the sidebar menu and the module tab. */
    title: string;
    singular: string;
    description: string;
    /** "auto": IDs are generated from idPrefix. "manual": the first field is the ID (e.g. class code). */
    idMode: "auto" | "manual";
    idPrefix?: string;
    idSize?: number;
    idLabel: string;
    fields: Field[];
    /** Use the standard narrow modal instead of the two-column wide form. */
    compactForm?: boolean;
    /** Optional field order used only by the datatable; the form keeps fields order. */
    tableOrder?: string[];
    /** People modules: avatar + name in the first column and photo upload in the form. */
    person?: { nameKey: string; subKey?: string };
    /** Column rendered bold as the record's main label. */
    primary?: string;
    extraColumns?: (db: Db) => Column<Row>[];
    validate?: (row: Row, db: Db, editingId: string | null) => string[];
    /** Builds the id of a new record (reference numbers from Settings → Numbering & References). */
    idGenerator?: (row: Row, taken: string[]) => string;
    afterSave?: (row: Row, db: Db) => void;
    deleteGuard?: (rows: Row[], db: Db) => string | null;
    deleteNote?: (rows: Row[], db: Db) => string;
    afterDelete?: (ids: Set<string>, db: Db) => void;
    hasDetails?: boolean;
    /** Extra buttons in the page header (e.g. Generate Schedule on Exam Schedules). */
    headerActions?: () => ReactNode;
    /** Historical/derived registers can be viewed and exported but are changed only by their workflow. */
    readOnly?: boolean;
    /** Override CRUD permissions when a workflow endpoint uses a resource name different from its table tab. */
    permissions?: Partial<Record<"create" | "edit" | "delete", string>>;
    /** Date field offered as a From / To range in the filter bar. */
    dateFilter?: string;
};
