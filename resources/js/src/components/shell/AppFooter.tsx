import { useOptionalOrganization } from "../../contexts/OrganizationContext";

export default function AppFooter() {
    const organization = useOptionalOrganization()?.organization;
    return <footer className="app-footer no-print">
        <p>2014 - {new Date().getFullYear()} © {organization?.name || "School"}. All Right Reserved</p>
        <p>Designed &amp; Developed by <a href="https://dreamstechnologies.com" target="_blank" rel="noreferrer">Dreams</a></p>
    </footer>;
}
