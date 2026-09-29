import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import Icon from "../components/Icon";
import Modal from "../components/Modal";

const initialLogs=[
 {id:"AUD-2026-1048",user:"Ahmed (Teacher)",action:"Changed Math Mark",module:"Examination Marks",oldValue:"72",newValue:"82",ip:"192.168.1.12",date:"25 Sep 2026 · 10:32 AM",status:"Success"},
 {id:"AUD-2026-1047",user:"Amina Yusuf (Admin)",action:"Changed Student Status",module:"Students",oldValue:"Pending",newValue:"Active",ip:"192.168.1.18",date:"25 Sep 2026 · 09:48 AM",status:"Success"},
 {id:"AUD-2026-1046",user:"Hassan Ali (Accountant)",action:"Updated Payment",module:"Payments",oldValue:"$400",newValue:"$450",ip:"102.68.14.22",date:"24 Sep 2026 · 03:15 PM",status:"Success"},
 {id:"AUD-2026-1045",user:"Admin User",action:"Changed Role Permission",module:"Permissions",oldValue:"Create: No",newValue:"Create: Yes",ip:"192.168.1.12",date:"24 Sep 2026 · 01:05 PM",status:"Success"},
 {id:"AUD-2026-1044",user:"Maryan Omar (Accountant)",action:"Updated Expense",module:"Expenses",oldValue:"$920",newValue:"$945",ip:"192.168.1.24",date:"23 Sep 2026 · 11:37 AM",status:"Success"},
 {id:"AUD-2026-1043",user:"Admin User",action:"Updated Employee Salary",module:"Salaries",oldValue:"$650",newValue:"$700",ip:"192.168.1.12",date:"22 Sep 2026 · 02:10 PM",status:"Success"},
];
const initialTrash=[
 {id:"STU-0091",name:"Abdiqani Warsame",type:"Student",deletedBy:"Admin User",date:"Sep 28, 2026 03:22 PM"},
 {id:"TCH-0018",name:"Safiya Mohamed",type:"Teacher",deletedBy:"Admin User",date:"Sep 27, 2026 11:04 AM"},
 {id:"EXP-0412",name:"Laboratory supplies",type:"Expense",deletedBy:"Hassan Ali",date:"Sep 26, 2026 01:18 PM"},
 {id:"USR-0024",name:"Old Staff Account",type:"User",deletedBy:"Admin User",date:"Sep 24, 2026 09:46 AM"},
];

export default function SystemPage(){
 const {pathname}=useLocation(),isTrash=pathname==="/trash";
 const [search,setSearch]=useState(""),[trash,setTrash]=useState(initialTrash),[selected,setSelected]=useState<any>(null),[removing,setRemoving]=useState<any>(null);
 const rows=useMemo(()=>isTrash?trash.filter(x=>`${x.name} ${x.type} ${x.id}`.toLowerCase().includes(search.toLowerCase())):initialLogs.filter(x=>`${x.user} ${x.action} ${x.module}`.toLowerCase().includes(search.toLowerCase())),[isTrash,search,trash]);
 const restore=(item:any)=>{setTrash(current=>current.filter(x=>x.id!==item.id));toast.success(`${item.name} restored`)};
 const removeForever=()=>{setTrash(current=>current.filter(x=>x.id!==removing.id));toast.success("Item permanently deleted from this frontend demo");setRemoving(null)};
 return <><div className="school-page-head"><div><div className="breadcrumb"><span>System Monitoring</span><span>/</span><b>{isTrash?"Trash":"Activity Logs"}</b></div><h1>{isTrash?"Trash":"Activity Logs"}</h1><p>{isTrash?"Restore deleted records or permanently remove them.":"Review account activity and important changes across the school system."}</p></div>{!isTrash&&<button className="btn btn-light">Export Logs</button>}</div>
 <section className="panel template-datatable audit-table"><div className="panel-toolbar"><div className="table-search"><Icon name="search" size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search audit trail"/></div><div className="table-tools"><select><option>{isTrash?"All Record Types":"All Sensitive Modules"}</option><option>Examination Marks</option><option>Student Status</option><option>Payments</option><option>Discounts</option><option>Expenses</option><option>Salaries</option><option>Permissions</option></select></div></div><div className="table-wrap"><table><thead>{isTrash?<tr><th><input type="checkbox"/></th><th>ID</th><th>Deleted Record</th><th>Type</th><th>Deleted By</th><th>Deleted On</th><th></th></tr>:<tr><th>Reference</th><th>Who</th><th>What Changed</th><th>Module</th><th>Old Value</th><th>New Value</th><th>When</th><th></th></tr>}</thead><tbody>{rows.map((item:any)=>isTrash?<tr key={item.id}><td><input type="checkbox"/></td><td><b className="record-id">{item.id}</b></td><td><b>{item.name}</b></td><td>{item.type}</td><td>{item.deletedBy}</td><td>{item.date}</td><td><div className="row-actions"><button title="Restore" onClick={()=>restore(item)}>↻</button><button className="danger" title="Delete Permanently" onClick={()=>setRemoving(item)}><Icon name="delete" size={15}/></button></div></td></tr>:<tr key={item.id}><td><b className="record-id">{item.id}</b></td><td><b>{item.user}</b></td><td>{item.action}</td><td>{item.module}</td><td><span className="audit-old">{item.oldValue}</span></td><td><span className="audit-new">{item.newValue}</span></td><td>{item.date}</td><td><div className="row-actions"><button title="View audit entry" onClick={()=>setSelected(item)}><Icon name="eye" size={15}/></button></div></td></tr>)}</tbody></table></div><div className="datatable-footer"><div>Row Per Page <select><option>10</option><option>25</option></select> Entries</div><div className="circle-pagination"><button>‹</button><b>1</b><button>›</button></div></div></section>
 <Modal open={!!selected} onClose={()=>setSelected(null)} title="Activity Details" footer={<button className="btn btn-primary" onClick={()=>setSelected(null)}>Close</button>}>{selected&&<div className="log-details"><p><span>Activity ID</span><b>{selected.id}</b></p><p><span>User</span><b>{selected.user}</b></p><p><span>Action</span><b>{selected.action}</b></p><p><span>Module</span><b>{selected.module}</b></p><p><span>IP Address</span><b>{selected.ip}</b></p><p><span>Date & Time</span><b>{selected.date}</b></p></div>}</Modal>
 <Modal variant="confirm" open={!!removing} onClose={()=>setRemoving(null)} title="Delete Permanently" subtitle="This record cannot be restored after permanent deletion." footer={<><button className="btn btn-cancel" onClick={()=>setRemoving(null)}>Cancel</button><button className="btn btn-delete-confirm" onClick={removeForever}>Yes, Delete</button></>}><></></Modal></>;
}
