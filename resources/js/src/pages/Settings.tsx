import { useState } from "react";
import { toast } from "sonner";
import Icon from "../components/Icon";
import Roles from "./Roles";
import { DEFAULT_RULES } from "../lib/numbering";
import Grading from "./Grading";
import StatusSettings from "./settings/StatusSettings";
import GraduationSettings from "./settings/GraduationSettings";
import OrganizationSettings from "./settings/OrganizationSettings";
import PaymentSettings from "./settings/PaymentSettings";
import { useSearchParams } from "react-router-dom";
import BranchSettings from "./settings/BranchSettings";
import SchoolFeaturesSettings from "./settings/SchoolFeaturesSettings";
import SidebarMenuOrdering from "./settings/SidebarMenuOrdering";
import { saveSetting, useSetting } from "../lib/remote";
import ModuleTabs from "../components/ModuleTabs";
import DatabaseUpdates from "./settings/DatabaseUpdates";
import { useSelector } from "react-redux";
import type { IRootState } from "../store";
import { SETTINGS_NAVIGATION } from "../lib/entityConfigs/settingsNavigation";

type SectionId = string;

// defaults match lib/numbering.ts; every new record's number is generated from these rules
const referenceRows=(Object.entries(DEFAULT_RULES) as [string,{prefix:string;format:string;padding:number}][]).map(([name,r])=>[name,r.prefix,r.format,String(r.padding),""]);
type SavedNumbering={rows?:string[][];enabled?:Record<string,boolean>;options?:{reset:boolean;duplicates:boolean;exports:boolean}}|null;
function ReferenceSettings(){
    // saved per branch in the database (the server numbers records with the same rules)
    const [server]=useSetting<SavedNumbering>("numbering",null);
    return <ReferenceEditor key={JSON.stringify(server)} saved={server}/>;
}
function ReferenceEditor({saved}:{saved:SavedNumbering}){
    // rules added in newer versions (e.g. Charge) are merged into settings saved earlier
    const merged=referenceRows.map(row=>(saved?.rows as string[][]|undefined)?.find(r=>r[0]===row[0])||row);
    const [rows,setRows]=useState<string[][]>(merged);
    const [enabled,setEnabled]=useState<Record<string,boolean>>({...Object.fromEntries(referenceRows.map(row=>[row[0],true])),...(saved?.enabled||{})});
    const [options,setOptions]=useState(saved?.options||{reset:true,duplicates:true,exports:true});
    const [isEditing,setIsEditing]=useState(!saved);
    const [baseline,setBaseline]=useState(()=>JSON.stringify({rows:merged,enabled:{...Object.fromEntries(referenceRows.map(row=>[row[0],true])),...(saved?.enabled||{})},options:saved?.options||{reset:true,duplicates:true,exports:true}}));
    const dirty=JSON.stringify({rows,enabled,options})!==baseline;
    const sequences:Record<string,number>={Student:241,Employee:1,Admission:1,Payment:20,Receipt:603,Expense:24,Payroll:1,Exam:1,Charge:1};
    const change=(index:number,field:number,value:string)=>setRows(current=>current.map((row,i)=>i===index?row.map((cell,j)=>j===field?value:cell):row));
    const preview=(row:string[])=>{const prefix=row[1]||"REF",format=row[2],padding=Math.max(2,Math.min(8,Number(row[3])||2)),sequence=String(sequences[row[0]]||1).padStart(padding,"0"),ym=new Date().toISOString().slice(0,7).replace("-","-");if(format==="Sequence Only")return `${prefix}-${sequence}`;if(format==="Year + Sequence")return `${prefix}-${ym.slice(0,4)}-${sequence}`;return `${prefix}-${ym}-${sequence}`};
    const [busy,setBusy]=useState(false);
    const save=async()=>{setBusy(true);const value={rows,enabled,options};const ok=await saveSetting("numbering",value);setBusy(false);if(!ok)return;setBaseline(JSON.stringify(value));setIsEditing(false);toast.success("Numbering and reference rules saved")};
    return <div className={`reference-settings ${isEditing?"is-editing":"is-saved"}`}>
        <div className="settings-title"><div><h2>Numbering & Reference System</h2><p>Configure unique, searchable references for every major school transaction.</p></div>{isEditing?<button className="btn btn-primary" onClick={save} disabled={!dirty||busy}>{busy?"Saving…":"Save Changes"}</button>:<button className="btn btn-primary" onClick={()=>setIsEditing(true)}><Icon name="edit" size={15}/> Edit</button>}</div>
        <div className="reference-warning"><Icon name="shield" size={17}/> References are generated once and remain unique. Existing transaction references will not be changed.</div>
        <section className="panel template-datatable"><div className="table-wrap"><table><thead><tr><th>Transaction</th><th>Prefix</th><th>Format</th><th>Sequence Padding</th><th>Live Preview</th><th>Enabled</th></tr></thead><tbody>{rows.map((row,index)=><tr key={row[0]} className={!enabled[row[0]]?"reference-disabled":""}><td><b>{row[0]}</b></td><td><input disabled={!isEditing||!enabled[row[0]]} className="reference-input prefix" value={row[1]} onChange={e=>change(index,1,e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""))}/></td><td><select disabled={!isEditing||!enabled[row[0]]} className="reference-input" value={row[2]} onChange={e=>change(index,2,e.target.value)}><option>Year + Sequence</option><option>Sequence Only</option><option>Year + Month + Sequence</option></select></td><td><input disabled={!isEditing||!enabled[row[0]]} className="reference-input padding" type="number" min="2" max="8" value={row[3]} onChange={e=>change(index,3,String(Math.max(2,Math.min(8,Number(e.target.value)||2))))}/></td><td><code>{enabled[row[0]]?preview(row):"Disabled"}</code></td><td><button disabled={!isEditing} type="button" aria-label={`Toggle ${row[0]} references`} className={`mini-toggle ${enabled[row[0]]?"on":""}`} onClick={()=>setEnabled(current=>({...current,[row[0]]:!current[row[0]]}))}><i/></button></td></tr>)}</tbody></table></div></section>
        <div className="reference-options panel"><label><input disabled={!isEditing} type="checkbox" checked={options.reset} onChange={e=>setOptions({...options,reset:e.target.checked})}/> Reset sequences at the start of each year</label><label><input disabled={!isEditing} type="checkbox" checked={options.duplicates} onChange={e=>setOptions({...options,duplicates:e.target.checked})}/> Prevent duplicate references across deleted records</label><label><input disabled={!isEditing} type="checkbox" checked={options.exports} onChange={e=>setOptions({...options,exports:e.target.checked})}/> Include references in exports, receipts, and audit logs</label></div>
    </div>
}

export default function Settings(){
    const user = useSelector((state: IRootState) => state.auth.user);
    const [params, setParams] = useSearchParams();
    const initial = params.get("section");
    const settingsOrder = user?.preferences?.sidebarOrder?.tabs?.settings || [];
    const sections = [...SETTINGS_NAVIGATION].sort((a, b) => {
        const ai = settingsOrder.indexOf(a.id), bi = settingsOrder.indexOf(b.id);
        return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi);
    });
    const [active,setActive] = useState<SectionId>(sections.some(item=>item.id===initial)?initial as SectionId:"organization");
    const select = (id:SectionId) => {setActive(id);setParams(id==="organization"?{}:{section:id},{replace:true})};
    return <div className="settings-page">
        <ModuleTabs group="system-administration"/>
        <div className="breadcrumb settings-breadcrumb"><span>Dashboard</span><span>›</span><b>Settings</b></div>
        <section className="settings-shell panel"><h1>Settings</h1><div className="settings-layout">
            <aside className="settings-nav">{sections.map(item=><button key={item.id} className={active===item.id?"active":""} onClick={()=>select(item.id)}><Icon name={item.icon} size={17}/>{item.label}</button>)}</aside>
            <main className="settings-content" key={active}>
                {active==="organization"?<OrganizationSettings/>
                :active==="sidebar-order"?<SidebarMenuOrdering/>
                :active==="branches"?<BranchSettings/>
                :active==="features"?<SchoolFeaturesSettings/>
                :active==="roles"?<Roles embedded/>
                :active==="payment"?<PaymentSettings/>
                :active==="grading"?<Grading/>
                :active==="status"?<StatusSettings/>
                :active==="graduation"?<GraduationSettings/>
                :active==="database"?<DatabaseUpdates/>
                :<ReferenceSettings/>}
            </main>
        </div></section>
    </div>;
}
