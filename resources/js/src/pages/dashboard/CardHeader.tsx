import { ReactNode } from "react";
import Icon, { IconName } from "../../components/Icon";

export default function CardHeader({ icon, tone, title, children }: { icon: IconName; tone: string; title: string; children?: ReactNode }) {
    return <div className="card-header">
        <div className="card-title-wrap">
            <span className={`title-icon bg-${tone}-transparent`}><Icon name={icon} size={16}/></span>
            <h5 className="card-title">{title}</h5>
        </div>
        {children}
    </div>;
}
