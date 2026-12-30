<?php

namespace App\Learning;

use App\Models\AcademicYear;
use App\Models\Section;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class LearningMaps
{
    /** @return array<string, mixed> */
    public function forViewer(Request $request): array
    {
        $viewer = $request->user();
        abort_unless($viewer->active && $viewer->school_id, 403);
        $filters = $request->validate([
            'student' => 'sometimes|integer|min:1',
            'section' => 'sometimes|integer|min:1',
            'grade' => 'sometimes|integer|between:1,6',
        ]);

        $year = AcademicYear::where('school_id', $viewer->school_id)
            ->where('is_current', true)->first(['id', 'name']);

        $context = match ($viewer->role) {
            'admin' => ['grade' => (int) ($filters['grade'] ?? 1)],
            'teacher' => $this->classroom($viewer, $year, $filters),
            'student', 'parent' => $this->household($viewer, $year, $filters['student'] ?? null),
            default => abort(403),
        };

        $grade = $context['grade'] ?? $context['section']['grade'] ?? null;
        $learner = $context['student'] ?? null;
        $subjects = $grade ? Subject::where('school_id', $viewer->school_id)
            ->where('grade', $grade)->orderBy('name')->orderBy('code')
            ->with('competencies:id,subject_id,description,position')
            ->get(['id', 'name', 'code', 'grade']) : collect();

        $ids = $subjects->pluck('competencies')->flatten(1)->pluck('id');
        $schedule = $year ? DB::table('curriculum_schedule')
            ->where('academic_year_id', $year->id)->whereIn('competency_id', $ids)
            ->pluck('grading_period_id', 'competency_id') : [];

        $progress = $year && $learner ? DB::table('competency_progress')
            ->where('academic_year_id', $year->id)->where('student_id', $learner['id'])
            ->whereIn('competency_id', $ids)
            ->pluck('status', 'competency_id') : [];

        return [
            'year' => $year,
            'periods' => $year?->gradingPeriods()->orderBy('starts_on')->get(['id', 'name', 'starts_on', 'ends_on']) ?? [],
            'schedule' => $schedule,
            'subjects' => $subjects,
            'progress' => $progress,
            ...$context,
        ];
    }

    /** @return Builder<Section> */
    public function assignedSections(User $teacher, AcademicYear $year): Builder
    {
        return Section::where('school_id', $teacher->school_id)
            ->where('academic_year_id', $year->id)
            ->whereHas('teachers', fn ($q) => $q->whereKey($teacher->id));
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    private function classroom(User $teacher, ?AcademicYear $year, array $filters): array
    {
        if (! $year) {
            return ['sections' => [], 'section' => null, 'students' => [], 'student' => null];
        }

        $sections = $this->assignedSections($teacher, $year)
            ->orderBy('grade')->orderBy('name')->get(['id', 'grade', 'name']);
        $section = $this->selected($sections, $filters['section'] ?? null);

        $students = $section ? $section->students()
            ->where('users.school_id', $teacher->school_id)->where('users.role', 'student')
            ->where('users.active', true)->orderBy('name')->orderBy('users.id')
            ->get(['users.id', 'users.name']) : collect();

        return [
            'sections' => $sections,
            'section' => $section,
            ...$this->learnerOptions($students, $filters['student'] ?? null),
        ];
    }

    /** @return array<string, mixed> */
    private function household(User $viewer, ?AcademicYear $year, ?int $studentId): array
    {
        $students = $viewer->role === 'student' ? collect([$viewer]) : $viewer->children()
            ->where('users.school_id', $viewer->school_id)->where('users.role', 'student')
            ->where('users.active', true)->orderBy('name')->orderBy('users.id')
            ->get(['users.id', 'users.name']);

        $options = $this->learnerOptions($students, $studentId);
        $student = $options['student'];
        $section = $year && $student ? Section::where('school_id', $viewer->school_id)
            ->where('academic_year_id', $year->id)
            ->whereHas('students', fn ($q) => $q->whereKey($student['id']))
            ->first(['id', 'grade', 'name']) : null;

        $teachers = $section ? $section->teachers()
            ->where('users.school_id', $viewer->school_id)->where('users.role', 'teacher')
            ->where('users.active', true)->orderBy('name')->pluck('users.name') : [];

        return [...$options, 'section' => $section, 'teachers' => $teachers];
    }

    /**
     * Never serialize a User model or its enrollment pivot into a family response.
     *
     * @param  Collection<int, User>  $students
     * @return array{students: mixed, student: array<string, mixed>|null}
     */
    private function learnerOptions(Collection $students, ?int $id): array
    {
        return [
            'students' => $students->map(fn (User $student) => $student->only('id', 'name')),
            'student' => $this->selected($students, $id)?->only('id', 'name'),
        ];
    }

    /**
     * Resolve all URL selections from the viewer's authorized rows.
     *
     * @template T of Section|User
     *
     * @param  Collection<int, T>  $choices
     * @return T|null
     */
    private function selected(Collection $choices, ?int $id): Section|User|null
    {
        if ($id === null) {
            return $choices->first();
        }

        return $choices->firstWhere('id', $id) ?? abort(404);
    }
}
