import { useLocation } from "react-router-dom";
import { entityForPath } from "../../lib/entities";
import EntityView from "./EntityView";

/** Generic record page: the module is chosen by the current path (lib/entities configs). */
export default function EntityPage() {
    const { pathname } = useLocation();
    const config = entityForPath(pathname);
    // keyed so tabs, filters and forms reset when switching modules
    return config ? <EntityView key={config.path} config={config}/> : null;
}
