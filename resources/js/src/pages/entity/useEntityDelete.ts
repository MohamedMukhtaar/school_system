import { useState } from "react";
import { toast } from "sonner";
import { CollectionApi, Collections, Rec, reloadCollection } from "../../lib/schoolData";
import { apiError } from "../../lib/remote";
import type { EntityConfig } from "../../lib/entities";

type Options = {
    config: EntityConfig;
    db: Collections;
    api: CollectionApi<Rec>;
    viewing: string | null;
    setViewing: (id: string | null) => void;
};

/** Rows waiting for delete confirmation, the module's delete guard and the delete action. */
export function useEntityDelete({ config, db, api, viewing, setViewing }: Options) {
    const [deleting, setDeleting] = useState<Rec[] | null>(null);
    const guard = deleting ? config.deleteGuard?.(deleting, db) ?? null : null;

    const confirmDelete = async (reason: string) => {
        if (!deleting || guard) return;
        const ids = new Set(deleting.map(d => d.id));
        // every table is in the database: the server keeps the reason in the activity log (Trash page)
        try {
            await api.removeMany([...ids], reason);
        } catch (error) {
            toast.error(apiError(error));
            return;
        }
        config.afterDelete?.(ids, db);
        if (["feePayments", "expensePayments", "expenses", "payroll"].includes(config.key)) {
            await reloadCollection("accounts");
        }
        toast.success(`${config.singular} deleted`);
        if (viewing && ids.has(viewing)) setViewing(null);
        setDeleting(null);
    };

    const note = deleting ? config.deleteNote?.(deleting, db) || "" : "";

    return { deleting, setDeleting, guard, confirmDelete, note };
}
