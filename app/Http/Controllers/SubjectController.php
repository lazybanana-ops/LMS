<?php

namespace App\Http\Controllers;

use App\Models\Competency;
use App\Models\School;
use App\Models\Subject;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
            if ($subject->exists && $subject->grade !== (int) $data['grade'] && $this->hasProgress($subject)) {
                throw ValidationException::withMessages(['grade' => 'This subject has student progress. Create a separate subject for another grade.']);
            }
            if ($subject->exists && $subject->grade !== (int) $data['grade'] && $this->hasClasswork($subject)) {
                throw ValidationException::withMessages(['grade' => 'This subject has classwork or discussions. Create a separate subject for another grade.']);
            }
            $school->subjects()->save($subject->fill($data));

            return 'Subject saved.';
        });
    }

    public function deleteSubject(Request $request, int $id): RedirectResponse
    {
        $response = $this->changeSchool($request, function (School $school) use ($id) {
            $subject = $school->subjects()->findOrFail($id);
            if ($subject->competencies()->exists()) {
                throw ValidationException::withMessages(['subject' => 'Remove competencies before deleting this subject.']);
            }
            if ($this->hasClasswork($subject)) {
                throw ValidationException::withMessages(['subject' => 'This subject still has classwork or discussions.']);
            }
            $subject->delete();

            return 'Subject deleted.';
        });

        return $response->setTargetUrl(route('subjects'));
    }

    private function hasClasswork(Subject $subject): bool
    {
        $scope = ['school_id' => $subject->school_id, 'subject_id' => $subject->id];

        return DB::table('class_posts')->where($scope)->exists() || DB::table('forum_posts')->where($scope)->exists();
    }

    public function saveSequence(Request $request, int $subject): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($request, $subject) {
            $competencies = $school->subjects()->findOrFail($subject)->competencies()->get(['id', 'position']);
            $data = $request->validate([
                'competency_ids' => ['present', 'array', 'list'],
                'competency_ids.*' => ['required', 'integer'],
            ]);
            $ids = array_map('intval', $data['competency_ids']);

            // Require a complete permutation, including any goals added since the page loaded.
            if (count($ids) !== $competencies->count() || array_diff($competencies->modelKeys(), $ids)) {
                throw ValidationException::withMessages(['competency_ids' => 'Include each goal in this subject exactly once. Refresh the map and try again.']);
            }

            $order = array_flip($ids);
            foreach ($competencies as $competency) {
                $competency->position = $order[$competency->id] + 1;
                if ($competency->isDirty('position')) {
                    $competency->save();
                }
            }

            return 'Learning map saved.';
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
            $subject = $school->subjects()->whereKey($data['subject_id'])->first();
            if (! $subject) {
                throw ValidationException::withMessages(['subject_id' => 'Choose a subject at this school.']);
            }

            if (! $competency->exists || $competency->subject_id !== $subject->id) {
                if ($competency->exists) {
                    $this->removeFromSequence($competency);
                }
                $competency->position = (int) $subject->competencies()->max('position') + 1;
            }

            $competency->fill($data)->save();

            return 'Competency saved.';
        });
    }

    public function deleteCompetency(Request $request, int $id): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($id) {
            $competency = $school->competencies()->findOrFail($id);
            $this->removeFromSequence($competency, deleting: true);
            $competency->delete();

            return 'Competency deleted.';
        });
    }

    private function removeFromSequence(Competency $competency, bool $deleting = false): void
    {
        if ($this->hasProgress($competency)) {
            $field = $deleting ? 'competency' : 'subject_id';
            throw ValidationException::withMessages([$field => 'A goal with student progress cannot be moved to another subject or deleted.']);
        }

        Competency::where('subject_id', $competency->subject_id)
            ->where('position', '>', $competency->position)->decrement('position');
    }

    private function hasProgress(Subject|Competency $record): bool
    {
        $ids = $record instanceof Subject
            ? $record->competencies()->reorder()->select('id')
            : [$record->id];

        return DB::table('competency_progress')->whereIn('competency_id', $ids)->exists();
    }
}
