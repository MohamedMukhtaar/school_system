import Icon from "./Icon";

export default function PageHeader({ title, description, actionLabel, onAction }: { title: string; description: string; actionLabel?: string; onAction?: () => void }) {
    return <div className="page-header"><div><div className="breadcrumb"><span>Administration</span><span>/</span><b>{title}</b></div><h1>{title}</h1><p>{description}</p></div>{actionLabel && <button className="btn btn-primary" onClick={onAction}><Icon name="plus" size={18}/>{actionLabel}</button>}</div>;
}
