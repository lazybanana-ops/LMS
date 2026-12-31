<?php

namespace App\Http\Controllers;

use App\Learning\LearningMaps;
use App\Learning\StudentPet;
use App\Models\School;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ProgressController extends SchoolWriteController
{
    public function __invoke(Request $request, LearningMaps $maps, StudentPet $pet): RedirectResponse
    {
        $teacher = $request->user();
        abort_unless($teacher->role === 'teacher' && $teacher->school_id && $teacher->active, 403);
        $data = $request->validate([
            'section_id' => ['required', 'integer'],
            'student_id' => ['required', 'integer'],
            'competency_id' => ['required', 'integer'],
            'status' => ['required', Rule::in(['not_started', 'practicing', 'mastered'])],
        ]);

        return $this->changeSchool($request, function (School $school) use ($teacher, $maps, $pet, $data) {
            $year = $school->academicYears()->where('is_current', true)->firstOrFail();
            $section = $maps->assignedSections($teacher, $year)->whereKey($data['section_id'])->firstOrFail();
            $student = $section->students()->where('users.school_id', $school->id)
                ->where('users.role', 'student')->where('users.active', true)
                ->whereKey($data['student_id'])->firstOrFail();

            $goal = $school->competencies()->where('subjects.grade', $section->grade)
                ->whereKey($data['competency_id'])->firstOrFail();

            $key = [
                'academic_year_id' => $year->id,
                'student_id' => $student->id,
                'competency_id' => $goal->id,
            ];

            if ($data['status'] === 'not_started') {
                DB::table('competency_progress')->where($key)->delete();
            } else {
                DB::table('competency_progress')->upsert([
                    ...$key, 'teacher_id' => $teacher->id, 'status' => $data['status'],
                    'created_at' => now(), 'updated_at' => now(),
                ], array_keys($key), ['status', 'teacher_id', 'updated_at']);
                if ($data['status'] === 'mastered') {
                    $pet->award($student, 'goal', $year->id, $goal->id);
                }
            }

            return 'Progress saved.';
        });
    }
}
