<?php

namespace App\Http\Controllers;

use App\Models\School;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ScheduleController extends SchoolWriteController
{
    public function __invoke(Request $request, int $competency): RedirectResponse
    {
        $request->validate([
            'academic_year_id' => ['required', 'integer'],
            'grading_period_id' => ['present', 'nullable', 'integer'],
        ]);

        return $this->changeSchool($request, function (School $school) use ($request, $competency) {
            $school->competencies()->findOrFail($competency);
            $year = $school->academicYears()->where('is_current', true)
                ->findOrFail($request->integer('academic_year_id'));

            $key = ['academic_year_id' => $year->id, 'competency_id' => $competency];
            $schedule = DB::table('curriculum_schedule');
            if (! $request->filled('grading_period_id')) {
                $schedule->where($key)->delete();
            } else {
                $period = $request->integer('grading_period_id');
                if (! $year->gradingPeriods()->whereKey($period)->exists()) {
                    throw ValidationException::withMessages(['grading_period_id' => 'Select a grading period in the current school year.']);
                }
                $schedule->updateOrInsert($key, ['grading_period_id' => $period]);
            }

            return 'Grading period updated.';
        });
    }
}
