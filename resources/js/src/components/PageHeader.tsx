import { useT } from "../lib/i18n";
import Icon from "./Icon";

export default function PageHeader({ title, description, actionLabel, onAction }: { title: string; description: string; actionLabel?: string; onAction?: () => void }) {
    const { tr } = useT();
    return <div className="page-header"><div><div className="breadcrumb"><span>{tr("Administration")}</span><span>/</span><b>{tr(title)}</b></div><h1>{tr(title)}</h1><p>{tr(description)}</p></div>{actionLabel && <button className="btn btn-primary" onClick={onAction}><Icon name="plus" size={18}/>{tr(actionLabel)}</button>}</div>;
}
