import { FormEvent, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import Icon from "../components/Icon";
import Modal from "../components/Modal";

type RecordRow = { id: string; name: string; secondary: string; group: string; value: string; status: string; date: string };
type PageConfig = { title: string; singular: string; description: string; tabs: string[]; columns: [string,string,string,string]; rows: RecordRow[]; fields: string[] };

const people = [
    ["STU-2026-001","Ayaan Mohamed","ayaan@school.edu","Grade 8 - A","Female","Active","Sep 04, 2026"],
    ["STU-2026-002","Ilyas Ahmed","ilyas@school.edu","Grade 7 - B","Male","Active","Sep 03, 2026"],
    ["STU-2026-003","Maryan Ali","maryan@school.edu","Grade 10 - A","Female","Active","Sep 02, 2026"],
    ["STU-2026-004","Yusuf Hassan","yusuf@school.edu","Grade 6 - C","Male","Inactive","Aug 29, 2026"],
    ["STU-2026-005","Hodan Abdi","hodan@school.edu","Grade 9 - B","Female","Active","Aug 28, 2026"],
    ["STU-2026-006","Omar Farah","omar@school.edu","Grade 11 - A","Male","Active","Aug 27, 2026"],
];
const academic = [
    ["CLS-01","Grade 8 - Section A","Room 204","32 Students","Ms. Fatima","Active","Sep 01, 2026"],
    ["CLS-02","Grade 7 - Section B","Room 108","29 Students","Mr. Hassan","Active","Sep 01, 2026"],
    ["CLS-03","Grade 10 - Section A","Room 302","31 Students","Ms. Amina","Active","Sep 01, 2026"],
    ["CLS-04","Grade 6 - Section C","Room 105","27 Students","Mr. Ali","Active","Sep 01, 2026"],
    ["CLS-05","Grade 9 - Section B","Room 207","30 Students","Ms. Sahra","Active","Sep 01, 2026"],
];
const finance = [
    ["INV-10021","Ayaan Mohamed","Grade 8 - A","$450.00","Tuition Fee","Paid","Sep 21, 2026"],
    ["INV-10022","Ilyas Ahmed","Grade 7 - B","$450.00","Tuition Fee","Pending","Sep 20, 2026"],
    ["INV-10023","Maryan Ali","Grade 10 - A","$520.00","Tuition Fee","Paid","Sep 19, 2026"],
    ["INV-10024","Yusuf Hassan","Grade 6 - C","$75.00","Transport Fee","Overdue","Sep 15, 2026"],
    ["INV-10025","Hodan Abdi","Grade 9 - B","$35.00","Library Fee","Pending","Sep 14, 2026"],
];
const library = [
    ["BK-00142","Introduction to Biology","978-0134093413","Science","12 Copies","Available","Sep 18, 2026"],
    ["BK-00143","Modern Mathematics","978-0321982384","Mathematics","8 Copies","Available","Sep 16, 2026"],
    ["BK-00144","World History","978-0131299714","History","3 Copies","Low Stock","Sep 14, 2026"],
    ["BK-00145","English Grammar","978-0194420778","Languages","10 Copies","Available","Sep 12, 2026"],
    ["BK-00146","Computer Science Basics","978-0262510875","Technology","0 Copies","Issued","Sep 09, 2026"],
];
const attendance = people.map((row,index) => [row[0],row[1],row[2],row[3],index === 3 ? "Absent" : "08:0"+(index+1)+" AM",index === 3 ? "Absent" : index === 4 ? "Late" : "Present","Sep 28, 2026"]);
const transport = [
    ["BUS-001","School Bus 01","Toyota Coaster","Route A - North","Driver: Ahmed","Active","Sep 22, 2026"],
    ["BUS-002","School Bus 02","Toyota Coaster","Route B - East","Driver: Farah","Active","Sep 21, 2026"],
    ["BUS-003","School Bus 03","Mercedes Sprinter","Route C - South","Driver: Omar","Maintenance","Sep 20, 2026"],
    ["BUS-004","School Van 01","Hyundai H1","Route D - West","Driver: Yusuf","Active","Sep 18, 2026"],
];
const exams = [
    ["EX-2026-01","Mathematics Midterm","Grade 8 - A","100 Marks","09:00 - 11:00","Scheduled","Oct 12, 2026"],
    ["EX-2026-02","English Midterm","Grade 8 - A","100 Marks","11:30 - 13:30","Scheduled","Oct 12, 2026"],
    ["EX-2026-03","Biology Practical","Grade 10 - A","50 Marks","09:00 - 10:30","Draft","Oct 13, 2026"],
    ["EX-2026-04","History Midterm","Grade 7 - B","100 Marks","09:00 - 11:00","Scheduled","Oct 14, 2026"],
];

const rows = (source: string[][]): RecordRow[] => source.map(item => ({ id:item[0], name:item[1], secondary:item[2], group:item[3], value:item[4], status:item[5], date:item[6] }));
const base = (title:string,singular:string,description:string,source:string[][],columns:[string,string,string,string],fields:string[],tabs=["All","Active","Inactive"]):PageConfig => ({title,singular,description,rows:rows(source),columns,fields,tabs});

const configs: Record<string,PageConfig> = {
    "/students": base("Students","Student","Manage student profiles, enrollment, and academic placement.",people,["Student","Class","Gender","Admission Date"],["Full Name","Admission Number","Email Address","Phone Number","Class","Section","Gender","Date of Birth"]),
    "/students/admissions": base("Student Admissions","Admission","Review and process new student applications.",people,["Applicant","Applying For","Gender","Applied Date"],["Student Name","Guardian Name","Guardian Phone","Applying Class","Previous School","Date of Birth"],["All Applications","Pending","Approved","Rejected"]),
    "/students/guardians": base("Parents & Guardians","Guardian","Maintain student guardian and emergency contact records.",people,["Guardian","Student / Class","Relationship","Added Date"],["Guardian Name","Student","Relationship","Phone Number","Email Address","Address"]),
    "/students/promotions": base("Student Promotions","Promotion","Promote students into their next class or academic session.",people,["Student","Current Class","Result","Updated"],["Academic Session","From Class","To Class","Student","Promotion Status"],["Promotion List","Promoted","Retained"]),
    "/teachers": base("Teachers","Teacher","Manage teaching staff, subjects, and class assignments.",people,["Teacher","Department","Subject","Joined Date"],["Full Name","Employee ID","Email Address","Phone Number","Department","Primary Subject","Qualification","Joining Date"]),
    "/staff": base("Staff Directory","Staff Member","Manage administrative and support staff records.",people,["Staff Member","Department","Position","Joined Date"],["Full Name","Employee ID","Email Address","Phone Number","Department","Designation","Joining Date"]),
    "/departments": base("Departments","Department","Organize academic and administrative departments.",academic,["Department","Location","Members","Created"],["Department Name","Department Head","Office Location","Description"],["All Departments","Academic","Administrative"]),
    "/payroll": base("Staff Payroll","Payroll Entry","Prepare and track monthly staff salary payments.",finance,["Employee","Period","Net Salary","Payment Date"],["Employee","Pay Period","Basic Salary","Allowances","Deductions","Payment Method"],["All Payroll","Paid","Pending"]),
    "/academics/classes": base("Classes & Sections","Class","Configure grades, sections, classrooms, and class teachers.",academic,["Class","Room","Students","Class Teacher"],["Class Name","Section","Room Number","Capacity","Class Teacher","Academic Session"]),
    "/academics/subjects": base("Subjects","Subject","Create subjects and assign them to classes and teachers.",academic,["Subject","Class","Weekly Periods","Teacher"],["Subject Name","Subject Code","Class","Teacher","Weekly Periods","Subject Type"]),
    "/academics/routine": base("Class Routine","Routine","Build and maintain weekly lesson timetables.",academic,["Class","Room","Periods","Class Teacher"],["Class","Day","Subject","Teacher","Start Time","End Time","Room"] ,["Weekly Routine","Monday","Tuesday","Wednesday","Thursday"]),
    "/academics/sessions": base("Academic Sessions","Session","Manage school years, terms, and active periods.",academic,["Session","Start Date","Terms","End Date"],["Session Name","Start Date","End Date","Number of Terms","Status"]),
    "/attendance/students": base("Student Attendance","Attendance","Record and monitor daily student attendance.",attendance,["Student","Class","Check In","Date"],["Date","Class","Student","Attendance Status","Check-in Time","Remarks"],["Daily Attendance","Present","Absent","Late"]),
    "/attendance/staff": base("Staff Attendance","Attendance","Track teacher and staff attendance and working hours.",attendance,["Staff Member","Department","Check In","Date"],["Date","Staff Member","Attendance Status","Check-in Time","Check-out Time","Remarks"],["Daily Attendance","Present","Absent","Late"]),
    "/attendance/leaves": base("Leave Requests","Leave Request","Review leave applications from students and staff.",people,["Applicant","Class / Department","Leave Type","Requested Date"],["Applicant","Leave Type","Start Date","End Date","Reason","Approval Status"],["All Requests","Pending","Approved","Rejected"]),
    "/exams/schedule": base("Exam Schedule","Exam","Plan examinations, rooms, dates, and invigilators.",exams,["Exam","Class","Marks / Time","Exam Date"],["Exam Name","Class","Subject","Exam Date","Start Time","End Time","Total Marks","Room"] ,["All Exams","Scheduled","Draft","Completed"]),
    "/exams/marks": base("Marks & Grades","Mark Entry","Enter, review, and publish student examination results.",exams,["Assessment","Class","Maximum Marks","Updated"],["Exam","Class","Subject","Student","Marks Obtained","Grade","Remarks"],["Mark Sheets","Draft","Published"]),
    "/exams/reports": base("Report Cards","Report Card","Generate and review student academic report cards.",people,["Student","Class","Average","Generated Date"],["Academic Session","Term","Class","Student","Template"],["All Reports","Generated","Pending"]),
    "/finance/fees": base("Fee Collection","Payment","Record payments and monitor outstanding student balances.",finance,["Student","Class","Amount / Type","Due Date"],["Student","Fee Type","Amount","Payment Date","Payment Method","Reference Number"],["All Invoices","Paid","Pending","Overdue"]),
    "/finance/structure": base("Fee Structure","Fee Item","Configure tuition and service charges by class.",finance,["Fee Name","Class","Amount","Effective Date"],["Fee Name","Academic Session","Class","Amount","Due Frequency","Description"],["All Fees","Tuition","Transport","Other"]),
    "/finance/expenses": base("Expenses","Expense","Record and categorize school operating expenses.",finance,["Expense","Category","Amount","Expense Date"],["Expense Title","Category","Amount","Expense Date","Payment Method","Reference","Description"],["All Expenses","Approved","Pending"]),
    "/reports/students": base("Student Report","Report","Review enrollment, class, gender, and status summaries.",people,["Student","Class","Gender","Admission Date"],["Academic Session","Class","Section","Student Status"],["All Students","Active","Inactive"]),
    "/reports/attendance": base("Attendance Report","Report","Analyze daily and monthly attendance across the school.",attendance,["Student","Class","Check In","Attendance Date"],["Date From","Date To","Class","Attendance Status"],["All Records","Present","Absent","Late"]),
    "/reports/exams": base("Exam Report","Report","Compare examination performance, grades, and pass rates.",exams,["Exam","Class","Marks / Time","Exam Date"],["Academic Session","Exam","Class","Subject"],["All Results","Scheduled","Completed"]),
    "/reports/finance": base("Finance Report","Report","Monitor collected fees, outstanding balances, and expenses.",finance,["Student","Class","Amount / Type","Transaction Date"],["Date From","Date To","Transaction Type","Payment Status"],["All Transactions","Paid","Pending","Overdue"]),
    "/reports/staff": base("Staff Report","Report","Review staffing, departments, roles, and employment status.",people,["Staff Member","Department","Position","Joined Date"],["Department","Designation","Employment Status","Joining Date"],["All Staff","Active","Inactive"]),
    "/library/books": base("Library Books","Book","Manage the school library catalogue and inventory.",library,["Book","Category","Availability","Added Date"],["Book Title","ISBN","Author","Category","Publisher","Total Copies","Shelf Number"] ,["All Books","Available","Issued","Low Stock"]),
    "/library/issues": base("Book Issues & Returns","Book Issue","Track borrowed books, due dates, and returns.",library,["Book","Borrower","Issue Detail","Due Date"],["Book","Member","Issue Date","Due Date","Notes"],["All Issues","Issued","Returned","Overdue"]),
    "/library/members": base("Library Members","Member","Manage student and staff library memberships.",people,["Member","Class / Department","Member Type","Joined Date"],["Member","Member Type","Membership Number","Start Date","Expiry Date"]),
    "/transport/vehicles": base("School Vehicles","Vehicle","Manage buses, vans, drivers, and vehicle capacity.",transport,["Vehicle","Model","Route / Driver","Updated"],["Vehicle Name","Registration Number","Model","Capacity","Driver","Insurance Expiry"] ,["All Vehicles","Active","Maintenance"]),
    "/transport/routes": base("Transport Routes","Route","Configure pickup routes, stops, timings, and fees.",transport,["Route","Vehicle","Stops","Updated"],["Route Name","Vehicle","Starting Point","Ending Point","Number of Stops","Monthly Fee"]),
    "/transport/drivers": base("Drivers","Driver","Maintain driver profiles and vehicle assignments.",people,["Driver","Vehicle","License","Joined Date"],["Driver Name","Phone Number","License Number","License Expiry","Assigned Vehicle","Address"]),
    "/communication/announcements": base("Announcements","Announcement","Publish notices to students, guardians, and staff.",exams,["Announcement","Audience","Priority","Publish Date"],["Title","Audience","Publish Date","Expiry Date","Priority","Message"],["All Announcements","Published","Draft","Expired"]),
    "/communication/events": base("School Events","Event","Plan school activities, meetings, and important dates.",exams,["Event","Audience","Venue / Time","Event Date"],["Event Title","Event Date","Start Time","End Time","Venue","Audience","Description"],["All Events","Upcoming","Completed"]),
    "/communication/messages": base("Messages","Message","Send and review communication across the school community.",people,["Recipient","Group","Subject","Sent Date"],["Recipients","Subject","Message","Delivery Channel","Schedule Date"],["Inbox","Sent","Drafts"]),
};

export default function SchoolFeature() {
    const { pathname } = useLocation();
    const config = configs[pathname] || configs["/students"];
    const [tab,setTab] = useState(config.tabs[0]);
    const [search,setSearch] = useState("");
    const [open,setOpen] = useState(false);
    const [editing,setEditing] = useState<RecordRow|null>(null);
    const [deleting,setDeleting] = useState<RecordRow|null>(null);
    const [form,setForm] = useState<Record<string,string>>({});
    const visible = useMemo(() => config.rows.filter(row => (tab === config.tabs[0] || row.status.toLowerCase() === tab.toLowerCase()) && `${row.name} ${row.id} ${row.secondary} ${row.group}`.toLowerCase().includes(search.toLowerCase())),[config,search,tab]);
    const startCreate = () => { setEditing(null); setForm({}); setOpen(true); };
    const startEdit = (row:RecordRow) => { setEditing(row); setForm({[config.fields[0]]:row.name,[config.fields[1]]:row.id}); setOpen(true); };
    const submit = (event:FormEvent) => { event.preventDefault(); toast.success(`${config.singular} ${editing ? "updated" : "created"} in the frontend demo`); setOpen(false); };
    return <>
        <div className="school-page-head"><div><div className="breadcrumb"><span>School Management</span><span>/</span><b>{config.title}</b></div><h1>{config.title}</h1><p>{config.description}</p></div><div><button className="btn btn-light"><span>⇩</span> Export</button><button className="btn btn-primary" onClick={startCreate}><Icon name="plus" size={17}/> Add {config.singular}</button></div></div>
        <div className="school-stats"><div><span className="blue"><Icon name="users"/></span><small>Total Records</small><b>{config.rows.length * 24}</b></div><div><span className="green"><Icon name="shield"/></span><small>Active</small><b>{config.rows.filter(row=>!["Inactive","Overdue","Draft"].includes(row.status)).length * 19}</b></div><div><span className="coral"><Icon name="logs"/></span><small>This Month</small><b>+{config.rows.length * 3}</b></div><div><span className="violet"><Icon name="dashboard"/></span><small>Pending Review</small><b>{Math.max(2,config.rows.length-2)}</b></div></div>
        <div className="school-tabs standalone-tabs">{config.tabs.map(item=><button className={tab===item?"active":""} onClick={()=>setTab(item)} key={item}>{item}</button>)}</div>
        <section className="panel school-table-panel template-datatable"><div className="panel-toolbar"><div className="table-search"><Icon name="search" size={17}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search"/></div><div className="table-tools"><select><option>Select {config.title}</option><option>All Records</option></select><select><option>{config.columns[1]}</option><option>All</option></select></div></div><div className="table-wrap"><table><thead><tr><th><input type="checkbox"/></th><th>ID</th>{config.columns.map(column=><th key={column}>{column}</th>)}<th>Status</th><th></th></tr></thead><tbody>{visible.map((row,index)=><tr key={row.id}><td><input type="checkbox"/></td><td><b className="record-id">{row.id}</b></td><td><div className="user-cell"><img className="table-avatar" src={`/assets/img/profiles/avatar-0${(index%6)+1}.jpg`} alt=""/><div><b>{row.name}</b><small>{row.secondary}</small></div></div></td><td>{row.group}</td><td>{row.value}</td><td>{row.date}</td><td><span className={`status-pill ${row.status.toLowerCase().replace(" ","-")}`}><i/> {row.status}</span></td><td><div className="row-actions"><button title="View"><Icon name="eye" size={15}/></button><button onClick={()=>startEdit(row)} title="Edit"><Icon name="edit" size={15}/></button><button className="danger" onClick={()=>setDeleting(row)} title="Delete"><Icon name="delete" size={15}/></button></div></td></tr>)}</tbody></table></div><div className="datatable-footer"><div>Row Per Page <select><option>10</option><option>25</option><option>50</option></select> Entries</div><div className="circle-pagination"><button>‹</button><b>1</b><button>›</button></div></div></section>
        <Modal open={open} onClose={()=>setOpen(false)} title={`${editing?"Edit":"Add"} ${config.singular}`} size="wide" footer={<><button className="btn btn-cancel" onClick={()=>setOpen(false)}>Cancel</button><button className="btn btn-primary" form="school-feature-form">{editing?"Save Changes":`Add ${config.singular}`}</button></>}><form id="school-feature-form" className="form-grid clean-form" onSubmit={submit}><div className="image-upload-row full"><div className="image-placeholder"><span>⊕</span>Add Image</div><div><button type="button" className="upload-button">Upload Image</button><p>JPEG, PNG up to 2 MB</p></div></div>{config.fields.map((field,index)=><label className={`field ${index===config.fields.length-1&&config.fields.length%2===1?"full":""}`} key={field}><span>{field}{index<2&&<i> *</i>}</span>{field.includes("Date")?<input type="date" required={index<2} value={form[field]||""} onChange={e=>setForm({...form,[field]:e.target.value})}/>:field.includes("Description")||field.includes("Message")?<textarea rows={4} value={form[field]||""} onChange={e=>setForm({...form,[field]:e.target.value})}/>:field.includes("Class")||field.includes("Status")||field.includes("Type")?<select required={index<2} value={form[field]||""} onChange={e=>setForm({...form,[field]:e.target.value})}><option value="">Select</option><option>Option One</option><option>Option Two</option></select>:<input required={index<2} value={form[field]||""} onChange={e=>setForm({...form,[field]:e.target.value})}/>}</label>)}</form></Modal>
        <Modal variant="confirm" open={!!deleting} onClose={()=>setDeleting(null)} title={`Delete ${config.singular}`} subtitle={`Are you sure you want to delete ${config.singular.toLowerCase()}?`} footer={<><button className="btn btn-cancel" onClick={()=>setDeleting(null)}>Cancel</button><button className="btn btn-delete-confirm" onClick={()=>{toast.success("Removed from frontend demo");setDeleting(null)}}>Yes Delete</button></>}><></></Modal>
    </>;
}
