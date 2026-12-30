<?php

namespace App\Http\Controllers;

use App\Models\AcademicYear;
use App\Models\GradingPeriod;
use App\Models\School;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AcademicCalendarController extends SchoolWriteController
{
    private const DATES = [
        'name' => ['required', 'string', 'max:100'],
        'starts_on' => ['required', 'date_format:Y-m-d'],
        'ends_on' => ['required', 'date_format:Y-m-d', 'after:starts_on'],
    ];

    public function saveYear(Request $request, ?int $id = null): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($request, $id) {
            $year = $id === null ? new AcademicYear : $school->academicYears()->findOrFail($id);
            $data = $request->validate(self::DATES + ['is_current' => ['boolean']]);

            $others = $school->academicYears()->whereKeyNot($year->id ?? 0);
            if ((clone $others)->where('name', $data['name'])->exists()) {
                throw ValidationException::withMessages(['name' => 'This year name is already in use.']);
            }
            if ((clone $others)->where('starts_on', '<=', $data['ends_on'])->where('ends_on', '>=', $data['starts_on'])->exists()) {
                throw ValidationException::withMessages(['starts_on' => 'These dates overlap another academic year.']);
            }

            if ($year->exists && $year->gradingPeriods()->where(function ($query) use ($data) {
                $query->where('starts_on', '<', $data['starts_on'])->orWhere('ends_on', '>', $data['ends_on']);
            })->exists()) {
                throw ValidationException::withMessages(['starts_on' => 'Include all existing grading periods in the date range.']);
            }

            if ($data['is_current'] ?? false) {
                $others->where('is_current', true)->update(['is_current' => false]);
            }

            $school->academicYears()->save($year->fill($data));

            return 'Academic year saved.';
        });
    }

    public function deleteYear(Request $request, int $id): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($id) {
            $year = $school->academicYears()->findOrFail($id);

            if ($year->gradingPeriods()->exists() || $year->sections()->exists()) {
                throw ValidationException::withMessages(['year' => 'Remove sections and grading periods before deleting this year.']);
            }
            if (DB::table('competency_progress')->where('academic_year_id', $year->id)->exists()) {
                throw ValidationException::withMessages(['year' => 'Keep this school year because it contains student progress.']);
            }
            $year->delete();

            return 'Academic year deleted.';
        });
    }

    public function savePeriod(Request $request, ?int $id = null): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($request, $id) {
            $period = $id === null ? new GradingPeriod : $school->gradingPeriods()->findOrFail($id);
            $data = $request->validate(self::DATES + ['academic_year_id' => ['required', 'integer']]);
            $year = $school->academicYears()->whereKey($data['academic_year_id'])->first();
            if (! $year) {
                throw ValidationException::withMessages(['academic_year_id' => 'Choose an academic year at this school.']);
            }

            if ($data['starts_on'] < $year->starts_on || $data['ends_on'] > $year->ends_on) {
                throw ValidationException::withMessages(['starts_on' => 'The period must fall within the selected academic year.']);
            }

            $others = $year->gradingPeriods()->whereKeyNot($period->id ?? 0);
            if ((clone $others)->where('name', $data['name'])->exists()) {
                throw ValidationException::withMessages(['name' => 'A grading period already has this name in this year.']);
            }
            if ($others->where('starts_on', '<=', $data['ends_on'])->where('ends_on', '>=', $data['starts_on'])->exists()) {
                throw ValidationException::withMessages(['starts_on' => 'These dates overlap another grading period.']);
            }

            $period->fill($data)->save();

            return 'Grading period saved.';
        });
    }

    public function deletePeriod(Request $request, int $id): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($id) {
            $school->gradingPeriods()->findOrFail($id)->delete();

            return 'Grading period deleted.';
        });
    }
}
