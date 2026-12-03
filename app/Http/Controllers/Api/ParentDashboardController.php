<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Charge;
use App\Models\Notice;
use App\Models\Receipt;
use App\Models\ReportCard;
use App\Models\Responsible;
use App\Models\Result;
use App\Models\Student;
use App\Models\StudentAttendance;
use App\Traits\ApiResponseTrait;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Read-only guardian portal. Every query is scoped through the logged-in
 * responsible record, so a parent cannot obtain another family's details by
 * changing an id in the browser.
 */
class ParentDashboardController extends Controller
{
    use ApiResponseTrait;

    public function show(Request $request)
    {
        [$responsible, $students, $studentIds] = $this->portalContext($request, [
            'currentEnrollment.schoolClass:id,name,section',
        ]);

        $charges = Charge::query()
            ->whereIn('student_id', $studentIds)
            ->where('status', '!=', 'cancelled')
            ->with('feeType:id,name')
            ->latest('issue_date')
            ->get()
            ->groupBy('student_id');

        $attendance = StudentAttendance::query()
            ->whereIn('student_id', $studentIds)
            ->whereDate('attendance_date', '>=', now()->startOfMonth()->toDateString())
            ->selectRaw("student_id, SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count, COUNT(*) as total_count")
            ->groupBy('student_id')
            ->get()
            ->keyBy('student_id');

        $payments = Receipt::query()
            ->whereIn('student_id', $studentIds)
            ->where('status', '!=', 'cancelled')
            ->with(['student:id,first_name,last_name', 'charge.feeType:id,name'])
            ->latest('payment_date')
            ->latest('id')
            ->limit(8)
            ->get();

        $results = Result::query()
            ->whereIn('student_id', $studentIds)
            ->with(['student:id,first_name,last_name', 'exam:id,name', 'subject:id,name'])
            ->latest('id')
            ->limit(8)
            ->get();

        $notices = $this->noticesQuery()->limit(5)->get();

        $children = $students->map(function (Student $student) use ($charges, $attendance) {
            $studentCharges = $charges->get($student->id, collect());
            $attendanceRow = $attendance->get($student->id);
            $recorded = (int) ($attendanceRow?->total_count ?? 0);
            $present = (int) ($attendanceRow?->present_count ?? 0);

            return [
                'id' => (string) $student->id,
                'name' => $student->full_name,
                'admission_no' => $student->admission_no,
                'photo' => $student->photo,
                'status' => $student->status,
                'class' => $this->classLabel($student),
                'outstanding' => round((float) $studentCharges->sum(fn (Charge $charge) => (float) $charge->balance), 2),
                'charges' => $studentCharges->count(),
                'attendance_present' => $present,
                'attendance_total' => $recorded,
                'attendance_rate' => $recorded ? round($present * 100 / $recorded, 1) : null,
            ];
        })->values();

        $attendanceRates = $children->pluck('attendance_rate')->filter(fn ($rate) => $rate !== null);

        return $this->successResponse([
            'parent' => ['name' => $responsible->name, 'phone' => $responsible->phone1],
            'summary' => [
                'children' => $children->count(),
                'outstanding' => round((float) $children->sum('outstanding'), 2),
                'payments' => $payments->count(),
                'attendance_rate' => $attendanceRates->isNotEmpty() ? round((float) $attendanceRates->avg(), 1) : null,
            ],
            'children' => $children,
            'recent_payments' => $payments->map(fn (Receipt $receipt) => [
                'id' => $receipt->receipt_no ?: (string) $receipt->id,
                'student' => $receipt->student?->full_name,
                'fee' => $receipt->charge?->feeType?->name ?: 'Student payment',
                'amount' => (float) $receipt->amount_paid,
                'date' => optional($receipt->payment_date)->toDateString(),
            ])->values(),
            'recent_results' => $results->map(fn (Result $result) => [
                'id' => (string) $result->id,
                'student' => $result->student?->full_name,
                'exam' => $result->exam?->name,
                'subject' => $result->subject?->name,
                'marks' => (float) $result->marks_obtained,
                'max_marks' => (float) $result->max_marks,
                'percentage' => (float) $result->percentage,
                'grade' => $result->grade,
                'passed' => (bool) $result->is_pass,
            ])->values(),
            'notices' => $notices->map(fn (Notice $notice) => $this->formatNotice($notice))->values(),
        ], 'Parent dashboard loaded.');
    }

    public function children(Request $request)
    {
        [$responsible, $students, $studentIds] = $this->portalContext($request, [
            'currentEnrollment.schoolClass.level:id,name',
            'currentEnrollment.schoolClass.shift:id,name',
            'currentEnrollment.academicYear:id,name',
        ]);

        $charges = Charge::query()
            ->whereIn('student_id', $studentIds)
            ->where('status', '!=', 'cancelled')
            ->get()
            ->groupBy('student_id');

        $attendance = StudentAttendance::query()
            ->whereIn('student_id', $studentIds)
            ->selectRaw("student_id, SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count, SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_count, SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late_count, COUNT(*) as total_count")
            ->groupBy('student_id')
            ->get()
            ->keyBy('student_id');

        $rows = $students->map(function (Student $student) use ($charges, $attendance) {
            $studentCharges = $charges->get($student->id, collect());
            $att = $attendance->get($student->id);
            $recorded = (int) ($att?->total_count ?? 0);
            $present = (int) ($att?->present_count ?? 0);
            $enrollment = $student->currentEnrollment;
            $schoolClass = $enrollment?->schoolClass;

            return [
                'id' => (string) $student->id,
                'name' => $student->full_name,
                'admission_no' => $student->admission_no,
                'photo' => $student->photo,
                'gender' => $student->gender,
                'dob' => optional($student->dob)->toDateString(),
                'phone' => $student->phone,
                'admission_date' => optional($student->admission_date)->toDateString(),
                'status' => $student->status,
                'class' => $this->classLabel($student),
                'level' => $schoolClass?->level?->name,
                'shift' => $schoolClass?->shift?->name,
                'academic_year' => $enrollment?->academicYear?->name,
                'roll_no' => $enrollment?->roll_no,
                'attendance_present' => $present,
                'attendance_absent' => (int) ($att?->absent_count ?? 0),
                'attendance_late' => (int) ($att?->late_count ?? 0),
                'attendance_total' => $recorded,
                'attendance_rate' => $recorded ? round($present * 100 / $recorded, 1) : null,
                'total_charged' => round((float) $studentCharges->sum(fn (Charge $charge) => (float) $charge->total_amount), 2),
                'total_paid' => round((float) $studentCharges->sum(fn (Charge $charge) => (float) $charge->paid_amount), 2),
                'outstanding' => round((float) $studentCharges->sum(fn (Charge $charge) => (float) $charge->balance), 2),
                'open_charges' => $studentCharges->filter(fn (Charge $charge) => (float) $charge->balance > 0)->count(),
            ];
        })->values();

        return $this->successResponse([
            'parent' => ['name' => $responsible->name, 'phone' => $responsible->phone1],
            'children' => $rows,
        ], 'Parent children loaded.');
    }

    public function attendance(Request $request)
    {
        [$responsible, $students, $studentIds] = $this->portalContext($request, [
            'currentEnrollment.schoolClass:id,name,section',
        ]);
        $targetIds = $this->filteredStudentIds($request, $studentIds);

        $month = trim((string) $request->query('month', ''));
        $fromDate = trim((string) $request->query('from_date', ''));
        $toDate = trim((string) $request->query('to_date', ''));
        $status = trim((string) $request->query('status', ''));

        $applyDateFilter = function ($q) use ($month, $fromDate, $toDate) {
            $q->when(preg_match('/^\d{4}-\d{2}$/', $month), function ($query) use ($month) {
                [$year, $mon] = explode('-', $month);
                $query->whereYear('attendance_date', (int) $year)->whereMonth('attendance_date', (int) $mon);
            })
            ->when(preg_match('/^\d{4}-\d{2}-\d{2}$/', $fromDate), fn ($query) => $query->whereDate('attendance_date', '>=', $fromDate))
            ->when(preg_match('/^\d{4}-\d{2}-\d{2}$/', $toDate), fn ($query) => $query->whereDate('attendance_date', '<=', $toDate));
        };

        $query = StudentAttendance::query()
            ->whereIn('student_id', $targetIds)
            ->with(['student:id,first_name,last_name,admission_no', 'schoolClass:id,name,section', 'subject:id,name'])
            ->tap($applyDateFilter)
            ->when($status !== '' && in_array(strtolower($status), ['present', 'absent', 'late', 'excused'], true), function ($q) use ($status) {
                $q->where('status', strtolower($status));
            })
            ->latest('attendance_date')
            ->latest('id');

        $records = (clone $query)->limit(300)->get();

        $totalsRow = StudentAttendance::query()
            ->whereIn('student_id', $targetIds)
            ->tap($applyDateFilter)
            ->selectRaw("
                SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count,
                SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_count,
                SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late_count,
                SUM(CASE WHEN status = 'excused' THEN 1 ELSE 0 END) as excused_count,
                COUNT(*) as total_count
            ")
            ->first();

        $total = (int) ($totalsRow?->total_count ?? 0);
        $present = (int) ($totalsRow?->present_count ?? 0);
        $late = (int) ($totalsRow?->late_count ?? 0);

        return $this->successResponse([
            'parent' => ['name' => $responsible->name, 'phone' => $responsible->phone1],
            'children' => $this->childOptions($students),
            'summary' => [
                'present' => $present,
                'absent' => (int) ($totalsRow?->absent_count ?? 0),
                'late' => $late,
                'excused' => (int) ($totalsRow?->excused_count ?? 0),
                'total' => $total,
                'rate' => $total ? round(($present + $late) * 100 / $total, 1) : null,
            ],
            'records' => $records->map(fn (StudentAttendance $row) => [
                'id' => (string) $row->id,
                'date' => optional($row->attendance_date)->toDateString(),
                'student_id' => (string) $row->student_id,
                'student' => $row->student?->full_name,
                'admission_no' => $row->student?->admission_no,
                'class' => $row->schoolClass ? trim($row->schoolClass->name . ($row->schoolClass->section ? ' - ' . $row->schoolClass->section : '')) : null,
                'subject' => $row->subject?->name,
                'status' => $row->status,
                'remarks' => $row->remarks,
            ])->values(),
        ], 'Parent attendance loaded.');
    }

    public function results(Request $request)
    {
        [$responsible, $students, $studentIds] = $this->portalContext($request, [
            'currentEnrollment.schoolClass:id,name,section',
        ]);
        $targetIds = $this->filteredStudentIds($request, $studentIds);
        $examId = $request->integer('exam_id');

        $allExams = Result::query()
            ->whereIn('student_id', $studentIds)
            ->with('exam:id,name')
            ->get()
            ->pluck('exam')
            ->filter()
            ->unique('id')
            ->values()
            ->map(fn ($exam) => ['id' => (string) $exam->id, 'name' => $exam->name]);

        $results = Result::query()
            ->whereIn('student_id', $targetIds)
            ->when($examId > 0, fn ($q) => $q->where('exam_id', $examId))
            ->with([
                'student:id,first_name,last_name,admission_no',
                'exam:id,name',
                'term:id,name',
                'academicYear:id,name',
                'subject:id,name',
            ])
            ->latest('id')
            ->get();

        $reportCards = ReportCard::query()
            ->whereIn('student_id', $targetIds)
            ->where('status', 'published')
            ->with([
                'student:id,first_name,last_name,admission_no',
                'schoolClass:id,name,section',
                'academicYear:id,name',
                'term:id,name',
            ])
            ->latest('published_at')
            ->latest('id')
            ->get();

        return $this->successResponse([
            'parent' => ['name' => $responsible->name, 'phone' => $responsible->phone1],
            'children' => $this->childOptions($students),
            'exams' => $allExams,
            'results' => $results->map(fn (Result $result) => [
                'id' => (string) $result->id,
                'student_id' => (string) $result->student_id,
                'student' => $result->student?->full_name,
                'admission_no' => $result->student?->admission_no,
                'exam_id' => (string) $result->exam_id,
                'exam' => $result->exam?->name,
                'term' => $result->term?->name,
                'academic_year' => $result->academicYear?->name,
                'subject' => $result->subject?->name,
                'marks' => (float) $result->marks_obtained,
                'max_marks' => (float) $result->max_marks,
                'percentage' => (float) $result->percentage,
                'grade' => $result->grade,
                'points' => (float) $result->points,
                'passed' => (bool) $result->is_pass,
                'remarks' => $result->remarks,
            ])->values(),
            'report_cards' => $reportCards->map(fn (ReportCard $card) => [
                'id' => (string) $card->id,
                'student_id' => (string) $card->student_id,
                'student' => $card->student?->full_name,
                'admission_no' => $card->student?->admission_no,
                'class' => $card->schoolClass ? trim($card->schoolClass->name . ($card->schoolClass->section ? ' - ' . $card->schoolClass->section : '')) : null,
                'academic_year' => $card->academicYear?->name,
                'term' => $card->term?->name,
                'total_marks' => (float) $card->total_marks,
                'total_max' => (float) $card->total_max,
                'average_percent' => (float) $card->average_percent,
                'gpa' => (float) $card->gpa,
                'overall_grade' => $card->overall_grade,
                'rank_in_class' => $card->rank_in_class,
                'total_students' => $card->total_students,
                'teacher_remarks' => $card->teacher_remarks,
                'principal_remarks' => $card->principal_remarks,
                'published_at' => optional($card->published_at)->toDateString(),
            ])->values(),
        ], 'Parent results loaded.');
    }

    public function fees(Request $request)
    {
        [$responsible, $students, $studentIds] = $this->portalContext($request, [
            'currentEnrollment.schoolClass:id,name,section',
        ]);
        $targetIds = $this->filteredStudentIds($request, $studentIds);
        $fromDate = trim((string) $request->query('from_date', ''));
        $toDate = trim((string) $request->query('to_date', ''));

        $charges = Charge::query()
            ->whereIn('student_id', $targetIds)
            ->where('status', '!=', 'cancelled')
            ->when(preg_match('/^\d{4}-\d{2}-\d{2}$/', $fromDate), fn ($q) => $q->whereDate('issue_date', '>=', $fromDate))
            ->when(preg_match('/^\d{4}-\d{2}-\d{2}$/', $toDate), fn ($q) => $q->whereDate('issue_date', '<=', $toDate))
            ->with(['student:id,first_name,last_name,admission_no', 'feeType:id,name'])
            ->latest('issue_date')
            ->latest('id')
            ->get();

        $payments = Receipt::query()
            ->whereIn('student_id', $targetIds)
            ->where('status', '!=', 'cancelled')
            ->when(preg_match('/^\d{4}-\d{2}-\d{2}$/', $fromDate), fn ($q) => $q->whereDate('payment_date', '>=', $fromDate))
            ->when(preg_match('/^\d{4}-\d{2}-\d{2}$/', $toDate), fn ($q) => $q->whereDate('payment_date', '<=', $toDate))
            ->with(['student:id,first_name,last_name,admission_no', 'charge:id,charge_no,fee_type_id', 'charge.feeType:id,name'])
            ->latest('payment_date')
            ->latest('id')
            ->get();

        return $this->successResponse([
            'parent' => ['name' => $responsible->name, 'phone' => $responsible->phone1],
            'children' => $this->childOptions($students),
            'summary' => [
                'charged' => round((float) $charges->sum(fn (Charge $charge) => (float) $charge->total_amount), 2),
                'discounts' => round((float) $charges->sum(fn (Charge $charge) => (float) $charge->discount), 2),
                'paid' => round((float) $payments->sum(fn (Receipt $receipt) => (float) $receipt->amount_paid), 2),
                'outstanding' => round((float) $charges->sum(fn (Charge $charge) => (float) $charge->balance), 2),
                'open_charges' => $charges->filter(fn (Charge $charge) => (float) $charge->balance > 0)->count(),
            ],
            'charges' => $charges->map(fn (Charge $charge) => [
                'id' => (string) $charge->id,
                'charge_no' => $charge->charge_no,
                'student_id' => (string) $charge->student_id,
                'student' => $charge->student?->full_name,
                'admission_no' => $charge->student?->admission_no,
                'fee' => $charge->feeType?->name ?: 'School fee',
                'period' => $charge->period,
                'issue_date' => optional($charge->issue_date)->toDateString(),
                'due_date' => optional($charge->due_date)->toDateString(),
                'amount' => (float) $charge->amount,
                'discount' => (float) $charge->discount,
                'tax' => (float) $charge->tax,
                'fine' => (float) $charge->fine,
                'total_amount' => (float) $charge->total_amount,
                'paid_amount' => (float) $charge->paid_amount,
                'balance' => (float) $charge->balance,
                'status' => $charge->status,
            ])->values(),
            'payments' => $payments->map(fn (Receipt $receipt) => [
                'id' => (string) $receipt->id,
                'receipt_no' => $receipt->receipt_no ?: (string) $receipt->id,
                'student_id' => (string) $receipt->student_id,
                'student' => $receipt->student?->full_name,
                'admission_no' => $receipt->student?->admission_no,
                'charge_no' => $receipt->charge?->charge_no,
                'fee' => $receipt->charge?->feeType?->name ?: 'Student payment',
                'amount' => (float) $receipt->amount_paid,
                'date' => optional($receipt->payment_date)->toDateString(),
                'method' => $receipt->method,
                'transaction_id' => $receipt->transaction_id,
                'remarks' => $receipt->remarks,
            ])->values(),
        ], 'Parent fees loaded.');
    }

    public function notices(Request $request)
    {
        [$responsible] = $this->portalContext($request);
        $notices = $this->noticesQuery()->limit(50)->get();

        return $this->successResponse([
            'parent' => ['name' => $responsible->name, 'phone' => $responsible->phone1],
            'notices' => $notices->map(fn (Notice $notice) => $this->formatNotice($notice))->values(),
        ], 'Parent notices loaded.');
    }

    /**
     * Resolve the signed-in parent's responsible record and all linked children.
     *
     * @param  array<int, string>  $studentWith
     * @return array{0: Responsible, 1: Collection<int, Student>, 2: Collection<int, int>}
     */
    private function portalContext(Request $request, array $studentWith = []): array
    {
        abort_unless($request->user()?->hasRole('parent'), 403, 'This portal is available only to parent accounts.');

        $responsible = Responsible::query()
            ->where('user_id', $request->user()->id)
            ->first();

        abort_unless($responsible, 403, 'This parent account is not linked to a responsible record.');

        $students = Student::query()
            ->where('responsible_id', $responsible->id)
            ->when($studentWith !== [], fn ($query) => $query->with($studentWith))
            ->orderBy('first_name')
            ->orderBy('last_name')
            ->get();

        return [$responsible, $students, $students->pluck('id')];
    }

    private function filteredStudentIds(Request $request, Collection $studentIds): Collection
    {
        $requested = $request->integer('student_id');
        if ($requested <= 0) {
            return $studentIds;
        }
        abort_unless($studentIds->contains($requested), 403, 'You can only view records for your own children.');

        return collect([$requested]);
    }

    private function childOptions(Collection $students): Collection
    {
        return $students->map(fn (Student $student) => [
            'id' => (string) $student->id,
            'name' => $student->full_name,
            'admission_no' => $student->admission_no,
            'class' => $this->classLabel($student),
        ])->values();
    }

    private function classLabel(Student $student): string
    {
        $schoolClass = $student->currentEnrollment?->schoolClass;

        return $schoolClass
            ? trim($schoolClass->name . ($schoolClass->section ? ' - ' . $schoolClass->section : ''))
            : 'No active class';
    }

    private function noticesQuery()
    {
        return Notice::query()
            ->whereIn('status', ['active', 'published'])
            ->where(function ($query) {
                $query->whereNull('audience')->orWhereIn('audience', ['all', 'parent', 'parents']);
            })
            ->latest('notice_date')
            ->latest('id');
    }

    private function formatNotice(Notice $notice): array
    {
        return [
            'id' => (string) $notice->id,
            'title' => $notice->title,
            'audience' => $notice->audience,
            'body' => $notice->body,
            'conclusion' => $notice->conclusion,
            'signatory' => $notice->signatory,
            'date' => optional($notice->notice_date)->toDateString(),
        ];
    }
}
