<?php

namespace App\Http\Controllers\Api;

use App\Models\Exam;
use App\Models\GradingScale;
use App\Models\ReportCard;
use App\Models\Result;
use App\Models\SchoolClass;
use App\Models\Term;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Report cards (table report_cards): one per student and term, built from the marks (results) of
 * every exam of that term. Totals, average, GPA, grade and position are worked out here; the
 * remarks and the status (draft / published) are kept when the cards are built again.
 */
class ReportCardController extends BaseController
{
    public function generate(Request $request)
    {
        abort_unless($request->user()?->can('edit report cards'), 403, 'You need the "edit report cards" permission.');
        $data = $request->validate([
            'class_id' => 'required|integer',
            'term_id' => 'nullable|integer',
            'exam_id' => 'nullable|integer',
        ]);
        $class = SchoolClass::findOrFail($data['class_id']);
        $termId = $data['term_id'] ?? (isset($data['exam_id']) ? Exam::whereKey($data['exam_id'])->value('term_id') : null)
            ?? Term::where('academic_year_id', $class->academic_year_id)->where('is_current', true)->value('id');
        abort_unless($termId, 422, 'Choose the term of the report cards.');
        $term = Term::findOrFail($termId);

        $marks = Result::where('class_id', $class->id)->where('term_id', $term->id)
            ->selectRaw('student_id, SUM(marks_obtained) AS total_marks, SUM(max_marks) AS total_max, SUM(points) AS total_points, COUNT(*) AS papers')
            ->groupBy('student_id')->get();
        abort_if($marks->isEmpty(), 422, "No marks are entered for {$class->name} in {$term->name}. Enter the exam marks first.");

        $bands = GradingScale::where('name', 'Standard')->where('status', 'active')->orderByDesc('min_percent')->get();
        $rows = $marks->map(function ($m) use ($bands) {
            $average = $m->total_max > 0 ? round($m->total_marks * 100 / $m->total_max, 2) : 0;
            return [
                'student_id' => $m->student_id,
                'total_marks' => round($m->total_marks, 2),
                'total_max' => round($m->total_max, 2),
                'average_percent' => $average,
                'total_points' => round($m->total_points, 2),
                'gpa' => $m->papers ? round($m->total_points / $m->papers, 2) : 0,
                'overall_grade' => $bands->first(fn ($band) => $band->min_percent <= $average)?->grade,
            ];
        })->sortByDesc('average_percent')->values();

        // position in class: equal averages share the same position
        $previous = null;
        $rank = 0;
        $rows = $rows->map(function ($row, $index) use (&$previous, &$rank) {
            if ($row['average_percent'] !== $previous) {
                $rank = $index + 1;
                $previous = $row['average_percent'];
            }
            return $row + ['rank_in_class' => $rank];
        });

        $saved = DB::transaction(function () use ($rows, $class, $term) {
            return $rows->map(function ($row) use ($class, $term, $rows) {
                $card = ReportCard::firstOrNew(['student_id' => $row['student_id'], 'academic_year_id' => $term->academic_year_id, 'term_id' => $term->id]);
                $card->fill($row + ['class_id' => $class->id, 'total_students' => $rows->count(), 'status' => $card->status ?? 'draft'])->save();
                return $card->fresh(['editor:id,name']);
            });
        });
        $this->logActivity("Report cards were built for {$class->name} ({$term->name})", $class, ['attributes' => ['report_cards' => $saved->count()]], 'updated');

        return $this->successResponse($saved->values(), "{$saved->count()} report cards built for {$class->name}, {$term->name}");
    }
}
