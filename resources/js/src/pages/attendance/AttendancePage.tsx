import { useLocation } from "react-router-dom";
import StudentAttendance from "./StudentAttendance";
import StaffAttendance from "./StaffAttendance";
import ExamAttendance from "./ExamAttendance";

/** Attendance pages: exam attendance (/exams/attendance), staff attendance (".../staff"), student attendance otherwise. */
export default function AttendancePage() {
    const { pathname } = useLocation();
    if (pathname === "/exams/attendance") return <ExamAttendance/>;
    return pathname.endsWith("/staff") ? <StaffAttendance/> : <StudentAttendance/>;
}
