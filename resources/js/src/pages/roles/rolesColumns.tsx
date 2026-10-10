import { Column } from "../../components/DataTable";
import { Tag, shortDate } from "../settings/settingsKit";
import { RoleRow } from "./roleUtils";

export const roleColumns: Column<RoleRow>[] = [
    { key: "name", header: "Role" },
    { key: "created", header: "Created Date", value: row => row.created, render: row => row.created ? shortDate(row.created) : "—" },
    { key: "status", header: "Status", value: () => "Active", render: () => <Tag value="ACTIVE"/> },
    { key: "user", header: "User" },
];
