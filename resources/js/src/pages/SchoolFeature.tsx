import { FormEvent, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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
const timetable = [
    ["TT-001","Mathematics","Grade 8 - A","08:00 - 08:45","Ms. Fatima · Room 204","Active","Monday"],
    ["TT-002","English","Grade 8 - A","08:50 - 09:35","Mr. Hassan · Room 204","Active","Monday"],
    ["TT-003","Biology","Grade 10 - A","09:45 - 10:30","Ms. Amina · Lab 02","Active","Tuesday"],
    ["TT-004","History","Grade 7 - B","10:35 - 11:20","Mr. Ali · Room 108","Active","Wednesday"],
    ["TT-005","Computer Science","Grade 9 - B","11:25 - 12:10","Ms. Sahra · ICT Lab","Active","Thursday"],
];

const rows = (source: string[][]): RecordRow[] => source.map(item => ({ id:item[0], name:item[1], secondary:item[2], group:item[3], value:item[4], status:item[5], date:item[6] }));
const base = (title:string,singular:string,description:string,source:string[][],columns:[string,string,string,string],fields:string[],tabs=["All","Active","Inactive"]):PageConfig => ({title,singular,description,rows:rows(source),columns,fields,tabs});

const configs: Record<string,PageConfig> = {
    "/students": base("Students","Student","Manage student profiles, enrollment, and academic placement.",people,["Student","Class","Gender","Admission Date"],["Full Name","Admission Number","Email Address","Phone Number","Class","Section","Gender","Date of Birth"]),
    "/students/parents": base("Parents","Parent","Manage parents, guardians, contacts, and student relationships.",people,["Parent","Student / Class","Relationship","Added Date"],["Parent Name","Student","Relationship","Phone Number","Email Address","Occupation"]),
    "/students/addresses": base("Student Addresses","Address","Maintain residential and emergency address records for students.",people,["Student","Class","City","Updated Date"],["Student","Address Line","District","City","Country","Postal Code"]),
    "/students/shifts": base("Student Shifts","Shift","Configure morning, afternoon, and evening student shifts.",academic,["Shift","Start Time","Students","End Time"],["Shift Name","Start Time","End Time","Description","Status"]),
    "/students/classes": base("Student Classes","Student Class","Assign students to academic classes, levels, and sections.",people,["Student","Class","Section","Assigned Date"],["Academic Year","Student","Level","Class","Section","Roll Number"]),
    "/students/admissions": base("Student Admissions","Admission","Review and process new student applications.",people,["Applicant","Applying For","Gender","Applied Date"],["Student Name","Guardian Name","Guardian Phone","Applying Class","Previous School","Date of Birth"],["All Applications","Pending","Approved","Rejected"]),
    "/students/guardians": base("Parents & Guardians","Guardian","Maintain student guardian and emergency contact records.",people,["Guardian","Student / Class","Relationship","Added Date"],["Guardian Name","Student","Relationship","Phone Number","Email Address","Address"]),
    "/students/promotions": base("Student Promotions","Promotion","Promote students into their next class or academic session.",people,["Student","Current Class","Result","Updated"],["Academic Session","From Class","To Class","Student","Promotion Status"],["Promotion List","Promoted","Retained"]),
    "/teachers": base("Teachers","Teacher","Manage teaching staff, subjects, and class assignments.",people,["Teacher","Department","Subject","Joined Date"],["Full Name","Employee ID","Email Address","Phone Number","Department","Primary Subject","Qualification","Joining Date"]),
    "/staff": base("Staff Directory","Staff Member","Manage administrative and support staff records.",people,["Staff Member","Department","Position","Joined Date"],["Full Name","Employee ID","Email Address","Phone Number","Department","Designation","Joining Date"]),
    "/departments": base("Departments","Department","Organize academic and administrative departments.",academic,["Department","Location","Members","Created"],["Department Name","Department Head","Office Location","Description"],["All Departments","Academic","Administrative"]),
    "/payroll": base("Staff Payroll","Payroll Entry","Prepare and track monthly staff salary payments.",finance,["Employee","Period","Net Salary","Payment Date"],["Employee","Pay Period","Basic Salary","Allowances","Deductions","Payment Method"],["All Payroll","Paid","Pending"]),
    "/academics/classes": base("Classes & Sections","Class","Configure grades, sections, classrooms, and class teachers.",academic,["Class","Room","Students","Class Teacher"],["Class Name","Section","Room Number","Capacity","Class Teacher","Academic Session"]),
    "/academics": base("Academics","Academic Year","Manage academic years, terms, opening dates, and current sessions.",academic,["Academic Year","Start Date","Terms","End Date"],["Academic Year","Start Date","End Date","Number of Terms","Status"]),
    "/academics/levels": base("Academic Levels","Level","Define the school levels used to organize classes and subjects.",academic,["Level","Code","Classes","Updated Date"],["Level Name","Level Code","Display Order","Description","Status"]),
    "/academics/subjects": base("Subjects","Subject","Create subjects and assign them to classes and teachers.",academic,["Subject","Class","Weekly Periods","Teacher"],["Subject Name","Subject Code","Class","Teacher","Weekly Periods","Subject Type"]),
    "/academics/subject-classes": base("Subject Classes","Subject Class","Map subjects to levels, classes, teachers, and weekly periods.",academic,["Subject","Class","Periods","Teacher"],["Academic Year","Level","Class","Subject","Teacher","Weekly Periods"]),
    "/academics/class-timetable": base("Class Timetable","Timetable Entry","Create and manage weekly class lesson schedules.",timetable,["Subject","Class","Time","Teacher / Room"],["Academic Year","Class","Day","Subject","Teacher","Start Time","End Time","Room"],["Weekly Timetable","Monday","Tuesday","Wednesday","Thursday","Friday"]),
    "/academics/teacher-timetable": base("Teacher Timetable","Teacher Schedule","Review and manage teaching periods for every teacher.",timetable,["Subject","Class","Time","Teacher / Room"],["Academic Year","Teacher","Day","Class","Subject","Start Time","End Time","Room"],["All Teachers","Monday","Tuesday","Wednesday","Thursday","Friday"]),
    "/academics/routine": base("Class Routine","Routine","Build and maintain weekly lesson timetables.",academic,["Class","Room","Periods","Class Teacher"],["Class","Day","Subject","Teacher","Start Time","End Time","Room"] ,["Weekly Routine","Monday","Tuesday","Wednesday","Thursday"]),
    "/academics/sessions": base("Academic Sessions","Session","Manage school years, terms, and active periods.",academic,["Session","Start Date","Terms","End Date"],["Session Name","Start Date","End Date","Number of Terms","Status"]),
    "/attendance/students": base("Student Attendance","Attendance","Record and monitor daily student attendance.",attendance,["Student","Class","Check In","Date"],["Date","Class","Student","Attendance Status","Check-in Time","Remarks"],["Daily Attendance","Present","Absent","Late"]),
    "/attendance/staff": base("Staff Attendance","Attendance","Track teacher and staff attendance and working hours.",attendance,["Staff Member","Department","Check In","Date"],["Date","Staff Member","Attendance Status","Check-in Time","Check-out Time","Remarks"],["Daily Attendance","Present","Absent","Late"]),
    "/attendance/leaves": base("Leave Requests","Leave Request","Review leave applications from students and staff.",people,["Applicant","Class / Department","Leave Type","Requested Date"],["Applicant","Leave Type","Start Date","End Date","Reason","Approval Status"],["All Requests","Pending","Approved","Rejected"]),
    "/exams/schedule": base("Exam Schedule","Exam","Plan examinations, rooms, dates, and invigilators.",exams,["Exam","Class","Marks / Time","Exam Date"],["Exam Name","Class","Subject","Exam Date","Start Time","End Time","Total Marks","Room"] ,["All Exams","Scheduled","Draft","Completed"]),
    "/exams": base("Exams","Exam","Create examinations and define their academic periods and status.",exams,["Exam","Academic Year","Term","Exam Date"],["Exam Name","Academic Year","Term","Start Date","End Date","Status"],["All Exams","Scheduled","Draft","Completed"]),
    "/exams/registrations": base("Exam Registrations","Registration","Register students for examinations and selected subjects.",people,["Student","Class","Exam","Registered Date"],["Exam","Student","Class","Subjects","Registration Date","Status"]),
    "/exams/schedules": base("Exam Schedules","Schedule","Plan exam subjects, dates, rooms, times, and invigilators.",exams,["Exam","Class","Time / Room","Exam Date"],["Exam","Class","Subject","Exam Date","Start Time","End Time","Room","Invigilator"]),
    "/exams/results": base("Exam Results","Result","Enter, verify, publish, and analyze examination results.",exams,["Exam","Class","Average","Published Date"],["Exam","Class","Subject","Student","Marks","Grade","Remarks"],["All Results","Draft","Published"]),
    "/exams/grades": base("Grades","Grade","Configure grade letters, score ranges, points, and remarks.",exams,["Grade","Score Range","Point","Updated Date"],["Grade Name","Minimum Score","Maximum Score","Grade Point","Remark"]),
    "/exams/marks": base("Marks & Grades","Mark Entry","Enter, review, and publish student examination results.",exams,["Assessment","Class","Maximum Marks","Updated"],["Exam","Class","Subject","Student","Marks Obtained","Grade","Remarks"],["Mark Sheets","Draft","Published"]),
    "/exams/reports": base("Report Cards","Report Card","Generate and review student academic report cards.",people,["Student","Class","Average","Generated Date"],["Academic Session","Term","Class","Student","Template"],["All Reports","Generated","Pending"]),
    "/finance/fees": base("Fee Collection","Payment","Record payments and monitor outstanding student balances.",finance,["Student","Class","Amount / Type","Due Date"],["Student","Fee Type","Amount","Payment Date","Payment Method","Reference Number"],["All Invoices","Paid","Pending","Overdue"]),
    "/finance/structure": base("Fee Structure","Fee Item","Configure tuition and service charges by class.",finance,["Fee Name","Class","Amount","Effective Date"],["Fee Name","Academic Session","Class","Amount","Due Frequency","Description"],["All Fees","Tuition","Transport","Other"]),
    "/finance/expenses": base("Expenses","Expense","Record and categorize school operating expenses.",finance,["Expense","Category","Amount","Expense Date"],["Expense Title","Category","Amount","Expense Date","Payment Method","Reference","Description"],["All Expenses","Approved","Pending"]),
    "/expenses": base("Expenses","Expense","Record and manage school operational expenses.",finance,["Expense","Charge","Amount","Expense Date"],["Expense Title","Expense Charge","Amount","Expense Date","Reference","Description"],["All Expenses","Approved","Pending"]),
    "/expenses/charges": base("Expense Charges","Expense Charge","Configure recurring and one-time school expense categories.",finance,["Charge","Category","Default Amount","Created Date"],["Charge Name","Category","Default Amount","Description","Status"]),
    "/expenses/payments": base("Expense Payments","Expense Payment","Track payments made against approved school expenses.",finance,["Payee","Expense","Amount","Payment Date"],["Expense","Payee","Amount","Payment Date","Payment Method","Reference"] ,["All Payments","Paid","Pending"]),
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
    const navigate = useNavigate();
    const config = configs[pathname] || configs["/students"];
    const [tab,setTab] = useState(config.tabs[0]);
    const [search,setSearch] = useState("");
    const [open,setOpen] = useState(false);
    const [editing,setEditing] = useState<RecordRow|null>(null);
    const [deleting,setDeleting] = useState<RecordRow|null>(null);
    const [viewing,setViewing] = useState<RecordRow|null>(null);
    const [detailTab,setDetailTab] = useState("Overview");
    const [form,setForm] = useState<Record<string,string>>({});
    const studentTabs = [{label:"Students",path:"/students"},{label:"Parents",path:"/students/parents"},{label:"Addresses",path:"/students/addresses"},{label:"Shifts",path:"/students/shifts"},{label:"Student Classes",path:"/students/classes"}];
    const expenseTabs = [{label:"Expenses",path:"/expenses"},{label:"Expense Charges",path:"/expenses/charges"},{label:"Expense Payments",path:"/expenses/payments"}];
    const timetableTabs = [{label:"Class Time Table",path:"/academics/class-timetable"},{label:"Teacher Time Table",path:"/academics/teacher-timetable"}];
    const isStudentModule = pathname === "/students" || pathname.startsWith("/students/");
    const isExpenseModule = pathname === "/expenses" || pathname.startsWith("/expenses/");
    const isTimetable = pathname.includes("timetable");
    const canView = pathname === "/students" || pathname === "/teachers";
    const visible = useMemo(() => config.rows.filter(row => (isStudentModule || isExpenseModule || tab === config.tabs[0] || (isTimetable ? row.date : row.status).toLowerCase() === tab.toLowerCase()) && `${row.name} ${row.id} ${row.secondary} ${row.group}`.toLowerCase().includes(search.toLowerCase())),[config,search,tab,isStudentModule,isExpenseModule,isTimetable]);
    const startCreate = () => { setEditing(null); setForm({}); setOpen(true); };
    const startEdit = (row:RecordRow) => { setEditing(row); setForm({[config.fields[0]]:row.name,[config.fields[1]]:row.id}); setOpen(true); };
    const submit = (event:FormEvent) => { event.preventDefault(); toast.success(`${config.singular} ${editing ? "updated" : "created"} in the frontend demo`); setOpen(false); };
    if(viewing) return <div className="record-details">
        <div className="details-heading"><div><h1>{config.singular} Details</h1><p>Complete {config.singular.toLowerCase()} profile and school information</p></div><button className="btn btn-light" onClick={()=>setViewing(null)}>← Back to {config.title}</button></div>
        <section className="details-profile panel"><div className="user-cell"><img className="details-avatar" src="/assets/img/profiles/avatar-01.jpg" alt=""/><div><h2>{viewing.name}</h2><p>{viewing.id} · {viewing.group}</p></div></div><div><span className="status-pill"><i/> {viewing.status}</span><small>School record</small><b>{viewing.value}</b></div></section>
        <div className="details-tabs">{["Overview","Identification","Academic","Attendance","Documents"].map(item=><button key={item} className={detailTab===item?"active":""} onClick={()=>setDetailTab(item)}>{item}</button>)}</div>
        {detailTab==="Overview"&&<div className="details-grid"><section className="panel detail-card"><h3><Icon name="users" size={18}/> Personal Information</h3><div><dl><dt>Record code</dt><dd>{viewing.id}</dd><dt>Full name</dt><dd>{viewing.name}</dd><dt>Date of birth</dt><dd>2008-04-12</dd><dt>Status</dt><dd>{viewing.status}</dd></dl><dl><dt>Record type</dt><dd>{config.singular}</dd><dt>Gender</dt><dd>Female</dd><dt>Nationality</dt><dd>Somali</dd><dt>Class / Department</dt><dd>{viewing.group}</dd></dl></div></section><section className="panel detail-card"><h3>Contact & Emergency</h3><div><dl><dt>Phone</dt><dd>+252 615 234 567</dd><dt>Country</dt><dd>Somalia</dd><dt>Address</dt><dd>Hodan District</dd><dt>Emergency phone</dt><dd>+252 615 900 100</dd></dl><dl><dt>Email</dt><dd>{viewing.secondary}</dd><dt>City</dt><dd>Mogadishu</dd><dt>Emergency contact</dt><dd>Mohamed Ali</dd></dl></div></section></div>}
        {detailTab==="Identification"&&<section className="panel detail-card"><h3>Identification & Registration</h3><div><dl><dt>Registration number</dt><dd>{viewing.id}</dd><dt>National ID</dt><dd>ID-2026-00481</dd><dt>Registration date</dt><dd>{viewing.date}</dd></dl><dl><dt>Document status</dt><dd>Verified</dd><dt>Record type</dt><dd>{config.singular}</dd><dt>Issued by</dt><dd>School Administration</dd></dl></div></section>}
        {detailTab==="Academic"&&<section className="panel detail-card"><h3>Academic Information</h3><div><dl><dt>Class / Department</dt><dd>{viewing.group}</dd><dt>Academic year</dt><dd>2026–2027</dd><dt>Current average</dt><dd>86%</dd></dl><dl><dt>Primary subject</dt><dd>{viewing.value}</dd><dt>Term</dt><dd>First Term</dd><dt>Performance</dt><dd>Very Good</dd></dl></div></section>}
        {detailTab==="Attendance"&&<section className="panel detail-card"><h3>Attendance Summary</h3><div><dl><dt>Present days</dt><dd>42</dd><dt>Absent days</dt><dd>2</dd><dt>Late arrivals</dt><dd>1</dd></dl><dl><dt>Attendance rate</dt><dd>95.4%</dd><dt>Last check-in</dt><dd>08:04 AM</dd><dt>Last updated</dt><dd>Today</dd></dl></div></section>}
        {detailTab==="Documents"&&<section className="panel detail-card"><h3>Documents</h3><div><dl><dt>Identity document</dt><dd>Verified</dd><dt>Registration form</dt><dd>Uploaded</dd></dl><dl><dt>Certificate</dt><dd>Uploaded</dd><dt>Medical record</dt><dd>Not uploaded</dd></dl></div></section>}
        <section className="panel detail-card notes-card"><h3>Notes</h3><p>No notes have been added for this record.</p></section>
    </div>;
    return <>
        <div className="school-page-head"><div><div className="breadcrumb"><span>School Management</span><span>/</span><b>{config.title}</b></div><h1>{config.title}</h1><p>{config.description}</p></div><div><button className="btn btn-light"><span>⇩</span> Export</button><button className="btn btn-primary" onClick={startCreate}><Icon name="plus" size={17}/> Add {config.singular}</button></div></div>
        <div className="school-tabs standalone-tabs">{isStudentModule?studentTabs.map(item=><button className={pathname===item.path?"active":""} onClick={()=>navigate(item.path)} key={item.path}>{item.label}</button>):isExpenseModule?expenseTabs.map(item=><button className={pathname===item.path?"active":""} onClick={()=>navigate(item.path)} key={item.path}>{item.label}</button>):isTimetable?timetableTabs.map(item=><button className={pathname===item.path?"active":""} onClick={()=>navigate(item.path)} key={item.path}>{item.label}</button>):config.tabs.map(item=><button className={tab===item?"active":""} onClick={()=>setTab(item)} key={item}>{item}</button>)}</div>
        {isTimetable&&<div className="school-tabs timetable-days">{config.tabs.map(item=><button className={tab===item?"active":""} onClick={()=>setTab(item)} key={item}>{item}</button>)}</div>}
        <section className="panel school-table-panel template-datatable"><div className="panel-toolbar"><div className="table-search"><Icon name="search" size={17}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search"/></div><div className="table-tools"><select><option>Select {config.title}</option><option>All Records</option></select><select><option>{config.columns[1]}</option><option>All</option></select></div></div><div className="table-wrap"><table><thead><tr><th><input type="checkbox"/></th><th>ID</th>{config.columns.map(column=><th key={column}>{column}</th>)}<th>Status</th><th></th></tr></thead><tbody>{visible.map((row,index)=><tr key={row.id}><td><input type="checkbox"/></td><td><b className="record-id">{row.id}</b></td><td><div className="user-cell"><img className="table-avatar" src={`/assets/img/profiles/avatar-0${(index%6)+1}.jpg`} alt=""/><div><b>{row.name}</b><small>{row.secondary}</small></div></div></td><td>{row.group}</td><td>{row.value}</td><td>{row.date}</td><td><span className={`status-pill ${row.status.toLowerCase().replace(" ","-")}`}><i/> {row.status}</span></td><td><div className="row-actions">{canView&&<button title="View" onClick={()=>{setDetailTab("Overview");setViewing(row)}}><Icon name="eye" size={15}/></button>}<button onClick={()=>startEdit(row)} title="Edit"><Icon name="edit" size={15}/></button><button className="danger" onClick={()=>setDeleting(row)} title="Delete"><Icon name="delete" size={15}/></button></div></td></tr>)}</tbody></table></div><div className="datatable-footer"><div>Row Per Page <select><option>10</option><option>25</option><option>50</option></select> Entries</div><div className="circle-pagination"><button>‹</button><b>1</b><button>›</button></div></div></section>
        <Modal open={open} onClose={()=>setOpen(false)} title={`${editing?"Edit":"Add"} ${config.singular}`} size="wide" footer={<><button className="btn btn-cancel" onClick={()=>setOpen(false)}>Cancel</button><button className="btn btn-primary" form="school-feature-form">{editing?"Save Changes":`Add ${config.singular}`}</button></>}><form id="school-feature-form" className="form-grid clean-form" onSubmit={submit}><div className="image-upload-row full"><div className="image-placeholder"><span>⊕</span>Add Image</div><div><button type="button" className="upload-button">Upload Image</button><p>JPEG, PNG up to 2 MB</p></div></div>{config.fields.map((field,index)=><label className={`field ${index===config.fields.length-1&&config.fields.length%2===1?"full":""}`} key={field}><span>{field}{index<2&&<i> *</i>}</span>{field.includes("Date")?<input type="date" required={index<2} value={form[field]||""} onChange={e=>setForm({...form,[field]:e.target.value})}/>:field.includes("Description")||field.includes("Message")?<textarea rows={4} value={form[field]||""} onChange={e=>setForm({...form,[field]:e.target.value})}/>:field.includes("Class")||field.includes("Status")||field.includes("Type")?<select required={index<2} value={form[field]||""} onChange={e=>setForm({...form,[field]:e.target.value})}><option value="">Select</option><option>Option One</option><option>Option Two</option></select>:<input required={index<2} value={form[field]||""} onChange={e=>setForm({...form,[field]:e.target.value})}/>}</label>)}</form></Modal>
        <Modal variant="confirm" open={!!deleting} onClose={()=>setDeleting(null)} title={`Delete ${config.singular}`} subtitle={`Are you sure you want to delete ${config.singular.toLowerCase()}?`} footer={<><button className="btn btn-cancel" onClick={()=>setDeleting(null)}>Cancel</button><button className="btn btn-delete-confirm" onClick={()=>{toast.success("Removed from frontend demo");setDeleting(null)}}>Yes Delete</button></>}><></></Modal>
    </>;
}
