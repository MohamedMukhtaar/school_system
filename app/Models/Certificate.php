<?php

namespace App\Models;

use App\Models\Concerns\BelongsToBranch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Table `certificates` (database/schema.sql). Generated with the schema; add business methods below. */
class Certificate extends Model
{
    use BelongsToBranch;

    protected $table = 'certificates';

    protected $fillable = [
        'certificate_no',
        'student_id',
        'branch_id',
        'type',
        'title',
        'academic_year_id',
        'class_id',
        'issue_date',
        'gpa',
        'division',
        'remarks',
        'file_path',
        'issued_by',
        'status',
    ];

    protected $casts = [
        'issue_date' => 'date:Y-m-d',
        'gpa' => 'decimal:2',
    ];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class, 'academic_year_id');
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class, 'branch_id');
    }

    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    public function issuedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'issued_by');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class, 'student_id');
    }
}
