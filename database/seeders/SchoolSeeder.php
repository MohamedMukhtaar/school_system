<?php

namespace Database\Seeders;

use App\Models\Account;
use App\Models\AcademicYear;
use App\Models\Branch;
use App\Models\ExpenseCategory;
use App\Models\FeeStructure;
use App\Models\FeeType;
use App\Models\GradingScale;
use App\Models\Level;
use App\Models\Term;
use App\Models\User;
use App\Support\CurrentBranch;
use Illuminate\Database\Seeder;

/**
 * Starting data for every branch: current academic year with terms, levels Grade 1–12, fee types and the
 * level fee structure, money accounts, grading scale and expense categories. Safe to run more than once.
 */
class SchoolSeeder extends Seeder
{
    public function run(): void
    {
        $main = Branch::firstOrCreate(['code' => 'MAIN'], ['name' => 'Main Branch', 'status' => 'active']);

        // every user without a branch goes to the main branch
        User::whereNull('branch_id')->update(['branch_id' => $main->id]);
        User::each(fn (User $u) => $u->branches()->syncWithoutDetaching([$u->branch_id => ['is_primary' => true, 'joined_at' => now()->toDateString()]]));

        Branch::each(fn (Branch $branch) => app(CurrentBranch::class)->within($branch, fn () => $this->seedBranch($branch)));
    }

    /** Starting data for one branch (also used when a new branch is added). */
    public function seedBranch(Branch $branch): void
    {
        $start = now()->month >= 9 ? now()->year : now()->year - 1;
        $year = AcademicYear::firstOrCreate(
            ['branch_id' => $branch->id, 'name' => "{$start}-" . ($start + 1)],
            ['start_date' => "{$start}-09-01", 'end_date' => ($start + 1) . '-06-30']
        );
        if (! AcademicYear::where('is_current', true)->exists()) {
            $year->makeCurrent();
        }
        foreach ([['Term 1', "{$start}-09-01", "{$start}-12-20"], ['Term 2', ($start + 1) . '-01-05', ($start + 1) . '-03-31'], ['Term 3', ($start + 1) . '-04-10', ($start + 1) . '-06-30']] as $i => [$name, $from, $to]) {
            Term::firstOrCreate(['academic_year_id' => $year->id, 'name' => $name], ['start_date' => $from, 'end_date' => $to, 'is_current' => false]);
        }

        $levels = collect(range(1, 12))->map(fn ($n) => Level::firstOrCreate(
            ['branch_id' => $branch->id, 'name' => "Grade {$n}"],
            ['code' => 'LVL-' . str_pad((string) $n, 2, '0', STR_PAD_LEFT), 'order_no' => $n]
        ));

        $tuition = FeeType::firstOrCreate(['branch_id' => $branch->id, 'name' => 'Tuition Fee'], ['applies_to' => 'monthly', 'description' => 'Monthly tuition']);
        $exam = FeeType::firstOrCreate(['branch_id' => $branch->id, 'name' => 'Examination Fee'], ['applies_to' => 'exam', 'description' => 'Per examination']);
        FeeType::firstOrCreate(['branch_id' => $branch->id, 'name' => 'Transport Fee'], ['applies_to' => 'monthly', 'description' => 'School bus']);
        FeeType::firstOrCreate(['branch_id' => $branch->id, 'name' => 'Registration Fee'], ['applies_to' => 'single', 'description' => 'Once on admission']);

        foreach ($levels as $level) {
            $monthly = $level->order_no <= 4 ? 10 : ($level->order_no <= 8 ? 15 : 20);
            FeeStructure::firstOrCreate(['fee_type_id' => $tuition->id, 'level_id' => $level->id, 'class_id' => null, 'exam_id' => null, 'academic_year_id' => $year->id], ['amount' => $monthly, 'is_required' => true]);
            FeeStructure::firstOrCreate(['fee_type_id' => $exam->id, 'level_id' => $level->id, 'class_id' => null, 'exam_id' => null, 'academic_year_id' => $year->id], ['amount' => 5, 'is_required' => true]);
        }

        Account::firstOrCreate(['branch_id' => $branch->id, 'account_name' => 'Cash on Hand'], ['account_type' => 'cash']);
        Account::firstOrCreate(['branch_id' => $branch->id, 'account_name' => 'EVC Plus Wallet'], ['account_type' => 'mobile']);
        Account::firstOrCreate(['branch_id' => $branch->id, 'account_name' => 'Bank Account'], ['account_type' => 'bank']);

        foreach ([['A', 90, 100, 4.0, 'Excellent'], ['B', 80, 89.99, 3.0, 'Very Good'], ['C', 70, 79.99, 2.0, 'Good'], ['D', 60, 69.99, 1.0, 'Fair'], ['E', 50, 59.99, 0.5, 'Pass'], ['F', 0, 49.99, 0, 'Fail']] as $i => [$grade, $min, $max, $points, $remarks]) {
            GradingScale::firstOrCreate(['branch_id' => $branch->id, 'name' => 'Standard', 'grade' => $grade], [
                'min_percent' => $min, 'max_percent' => $max, 'points' => $points, 'remarks' => $remarks, 'is_pass' => $grade !== 'F', 'order_no' => $i + 1,
            ]);
        }

        foreach (['Salaries', 'Utilities', 'Rent', 'Stationery', 'Maintenance', 'Transport', 'Other'] as $name) {
            ExpenseCategory::firstOrCreate(['branch_id' => $branch->id, 'name' => $name]);
        }
    }
}
