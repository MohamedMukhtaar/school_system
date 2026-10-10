import { useState } from "react";
import Icon from "../../components/Icon";
import GenerateScheduleModal from "./GenerateScheduleModal";

/** "Generate Schedule" button of the Exam Schedules page. */
export default function GenerateScheduleButton() {
    const [open, setOpen] = useState(false);
    return <>
        <button className="btn btn-light" onClick={() => setOpen(true)}><Icon name="refresh" size={16}/> Generate Schedule</button>
        <GenerateScheduleModal open={open} onClose={() => setOpen(false)}/>
    </>;
}
