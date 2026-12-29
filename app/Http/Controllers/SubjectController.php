<?php

namespace App\Http\Controllers;

use App\Models\Competency;
use App\Models\School;
use App\Models\Subject;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class SubjectController extends SchoolWriteController
{
    public function saveSubject(Request $request, ?int $id = null): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($request, $id) {
            $subject = $id === null ? new Subject : $school->subjects()->findOrFail($id);
            $data = $request->validate([
                'name' => ['required', 'string', 'max:100'],
                'code' => ['required', 'string', 'max:30'],
                'grade' => ['required', 'integer', 'between:1,6'],
            ]);
            $data['code'] = mb_strtoupper($data['code']);

            if ($school->subjects()->whereKeyNot($subject->id ?? 0)->where('grade', $data['grade'])->where('code', $data['code'])->exists()) {
                throw ValidationException::withMessages(['code' => 'This grade already has a subject with that code.']);
            }
            $school->subjects()->save($subject->fill($data));

            return 'Subject saved.';
        });
    }

    public function deleteSubject(Request $request, int $id): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($id) {
            $subject = $school->subjects()->findOrFail($id);
            if ($subject->competencies()->exists()) {
                throw ValidationException::withMessages(['subject' => 'Remove competencies before deleting this subject.']);
            }
            $subject->delete();

            return 'Subject deleted.';
        });
    }

    public function saveCompetency(Request $request, ?int $id = null): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($request, $id) {
            $competency = $id === null ? new Competency : $school->competencies()->findOrFail($id);
            $data = $request->validate([
                'subject_id' => ['required', 'integer'],
                'description' => ['required', 'string', 'max:1000'],
            ]);
            if (! $school->subjects()->whereKey($data['subject_id'])->exists()) {
                throw ValidationException::withMessages(['subject_id' => 'Choose a subject at this school.']);
            }

            $competency->fill($data)->save();

            return 'Competency saved.';
        });
    }

    public function deleteCompetency(Request $request, int $id): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($id) {
            $school->competencies()->findOrFail($id)->delete();

            return 'Competency deleted.';
        });
    }
}
