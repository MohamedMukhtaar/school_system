<?php

use App\Http\Controllers\Api\ActivityController;
use App\Http\Controllers\Api\BranchSettingController;
use App\Http\Controllers\Api\ExamPlanController;
use App\Http\Controllers\Api\GraduationController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OnlineExamController;
use App\Http\Controllers\Api\ParentDashboardController;
use App\Http\Controllers\Api\PromotionController;
use App\Http\Controllers\Api\ReportCardController;
use App\Http\Controllers\Api\ResponsibleFinanceController;
use App\Http\Controllers\Api\SchoolResourceController;
use App\Http\Controllers\Api\StudentAccountController;
use App\Http\Controllers\Api\TeacherLessonController;
use Illuminate\Support\Facades\Route;

/*
| School data (every table of database/schema.sql, see config/school.php).
| Permissions are checked inside the controllers ("view|create|edit|delete {module}").
*/
Route::middleware(['auth:sanctum', 'active.user', 'unlocked.session', 'branch'])->group(function () {
    // Settings (key / value per branch) and the grading system
    Route::get('/settings', [BranchSettingController::class, 'list']);
    Route::put('/settings/{key}', [BranchSettingController::class, 'save']);
    Route::put('/grading-scales/replace', [BranchSettingController::class, 'replaceGrades']);

    // Activity logs and trash (from the server's activity log)
    Route::get('/activity', [ActivityController::class, 'activity']);
    Route::get('/trash', [ActivityController::class, 'trash']);
    Route::post('/trash/{activity}/restore', [ActivityController::class, 'restoreItem']);
    Route::delete('/trash/{activity}', [ActivityController::class, 'purge']);

    // Notifications of the signed-in user
    Route::get('/notifications', [NotificationController::class, 'mine']);
    Route::post('/notifications/read-all', [NotificationController::class, 'readAll']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'read']);

    // Graduation history
    Route::get('/graduations', [GraduationController::class, 'list']);
    Route::post('/graduations', [GraduationController::class, 'store']);
    Route::delete('/graduations/{id}', [GraduationController::class, 'destroy']);

    // Exam planning: timetable of papers and seating
    Route::post('/exams/{id}/generate-schedule', [ExamPlanController::class, 'generateSchedule']);
    Route::post('/exams/{id}/seating', [ExamPlanController::class, 'seating']);

    // Online examination: teachers prepare papers; students can take only their own class papers.
    Route::get('/online-exams/manage', [OnlineExamController::class, 'manage']);
    Route::post('/online-exams', [OnlineExamController::class, 'store']);
    Route::patch('/online-exams/{id}', [OnlineExamController::class, 'updatePaper']);
    Route::post('/online-exams/{id}/questions', [OnlineExamController::class, 'addQuestion']);
    Route::delete('/online-exams/{id}/questions/{questionId}', [OnlineExamController::class, 'removeQuestion']);
    Route::post('/online-exams/{id}/publish', [OnlineExamController::class, 'publish']);
    Route::post('/online-exams/{id}/close', [OnlineExamController::class, 'close']);
    Route::get('/student/online-exams', [OnlineExamController::class, 'studentExams']);
    Route::post('/student/online-exams/{id}/start', [OnlineExamController::class, 'start']);
    Route::put('/student/online-exams/{id}/answers', [OnlineExamController::class, 'saveAnswers']);
    Route::post('/student/online-exams/{id}/submit', [OnlineExamController::class, 'submit']);
    Route::get('/student/online-results', [OnlineExamController::class, 'studentResults']);

    // Parent portal: the controller scopes every record to the signed-in responsible.
    Route::get('/parent/dashboard', [ParentDashboardController::class, 'show']);
    Route::get('/parent/children', [ParentDashboardController::class, 'children']);
    Route::get('/parent/attendance', [ParentDashboardController::class, 'attendance']);
    Route::get('/parent/results', [ParentDashboardController::class, 'results']);
    Route::get('/parent/fees', [ParentDashboardController::class, 'fees']);
    Route::get('/parent/notices', [ParentDashboardController::class, 'notices']);

    // Report cards (built from the term's exam marks)
    Route::post('/report-cards/generate', [ReportCardController::class, 'generate']);

    // Class changes and promotions (table transfers)
    Route::post('/students/{id}/change-class', [PromotionController::class, 'changeClass']);
    Route::post('/promotions', [PromotionController::class, 'promote']);
    Route::get('/branch-transfer-options/{branch}', [PromotionController::class, 'branchTransferOptions']);
    Route::post('/students/{id}/branch-transfer', [PromotionController::class, 'branchTransfer']);
    Route::post('/transfers/{id}/undo', [PromotionController::class, 'undo']);

    // Teacher Portal: daily lessons, limited to the signed-in teacher's own assignments
    Route::get('/teacher/lessons', [TeacherLessonController::class, 'index']);
    Route::post('/teacher/lessons', [TeacherLessonController::class, 'store']);
    Route::patch('/teacher/lessons/{id}', [TeacherLessonController::class, 'update']);
    Route::delete('/teacher/lessons/{id}', [TeacherLessonController::class, 'destroyLesson']);

    // Student fees
    Route::get('/students/{id}/statement', [StudentAccountController::class, 'statement']);
    Route::post('/charges/from-structure', [StudentAccountController::class, 'charge']);
    Route::post('/payments', [StudentAccountController::class, 'pay']);

    // Charges paid or promised by a student's responsible person / parent.
    Route::get('/responsible-finance/charges', [ResponsibleFinanceController::class, 'charges']);
    Route::get('/responsible-finance/open-charges', [ResponsibleFinanceController::class, 'openCharges']);
    Route::get('/responsible-finance/payments', [ResponsibleFinanceController::class, 'payments']);
    Route::post('/responsible-finance/payments', [ResponsibleFinanceController::class, 'storePayment']);
    Route::get('/responsible-finance/plans', [ResponsibleFinanceController::class, 'plans']);
    Route::post('/responsible-finance/plans', [ResponsibleFinanceController::class, 'storePlan']);
    Route::patch('/responsible-finance/plans/{id}/cancel', [ResponsibleFinanceController::class, 'cancelPlan']);

    // Generic CRUD (+ several lists in one request for the start-up load)
    Route::post('/uploads/photo', [SchoolResourceController::class, 'uploadPhoto']);
    Route::post('/batch', [SchoolResourceController::class, 'batch']);
    Route::get('/{resource}', [SchoolResourceController::class, 'index']);
    Route::post('/{resource}', [SchoolResourceController::class, 'store']);
    Route::post('/{resource}/bulk', [SchoolResourceController::class, 'bulk']);
    Route::get('/{resource}/trashed/list', [SchoolResourceController::class, 'trashed']);
    Route::post('/{resource}/{id}/restore', [SchoolResourceController::class, 'restoreRow']);
    Route::get('/{resource}/{id}', [SchoolResourceController::class, 'showRow']);
    Route::patch('/{resource}/{id}', [SchoolResourceController::class, 'updateRow']);
    Route::delete('/{resource}/{id}', [SchoolResourceController::class, 'destroyRow']);
});
