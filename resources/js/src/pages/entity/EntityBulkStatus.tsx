import { toast } from "sonner";
import { CollectionApi, Rec } from "../../lib/schoolData";
import { apiError } from "../../lib/remote";
import type { Field } from "../../lib/entities";

type Props = {
    statusField: Field;
    api: CollectionApi<Rec>;
    selected: Rec[];
    clear: () => void;
};

/** Bulk action: sets the status of every ticked row. */
export default function EntityBulkStatus({ statusField, api, selected, clear }: Props) {
    const change = (value: string) => {
        if (!value) return;
        Promise.resolve(api.upsertMany(selected.map(r => ({ ...r, status: value })))).then(() => {
            toast.success(`${selected.length} records set to ${value}`);
            clear();
        }, error => toast.error(apiError(error)));
    };

    return <select className="bulk-status" value="" onChange={e => change(e.target.value)}>
        <option value="">Change status…</option>
        {statusField.options!.map(o => <option key={o}>{o}</option>)}
    </select>;
}
