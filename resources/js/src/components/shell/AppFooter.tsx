import { useOptionalOrganization } from "../../contexts/OrganizationContext";
import { useT } from "../../lib/i18n";

export default function AppFooter() {
    const organization = useOptionalOrganization()?.organization;
    const { tr } = useT();
    return <footer className="app-footer no-print">
        <p>2014 - {new Date().getFullYear()} © {organization?.name || "School"}. {tr("All Right Reserved")}</p>
        <p>{tr("Al Masal School Management System")}</p>
    </footer>;
}
