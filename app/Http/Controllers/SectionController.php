<?php

namespace App\Http\Controllers;

use App\Models\School;
use App\Models\Section;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SectionController extends SchoolWriteController
{
    public function saveSection(Request $request, ?int $id = null): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($request, $id) {
            $section = $id === null ? new Section : $school->sections()->findOrFail($id);
            $data = $request->validate([
                'academic_year_id' => ['required', 'integer'],
                'name' => ['required', 'string', 'max:100'],
                'grade' => ['required', 'integer', 'between:1,6'],
            ]);

            $year = $school->academicYears()->whereKey($data['academic_year_id'])->first();
            if (! $year) {
                throw ValidationException::withMessages(['academic_year_id' => 'Choose an academic year at this school.']);
            }
            if ($year->sections()->whereKeyNot($section->id ?? 0)->where('grade', $data['grade'])->where('name', $data['name'])->exists()) {
                throw ValidationException::withMessages(['name' => 'This grade already has a section with that name this year.']);
            }

            if ($section->exists && $year->id !== $section->academic_year_id && $this->hasMembers($section)) {
                throw ValidationException::withMessages(['academic_year_id' => 'Remove the section’s members before changing its year.']);
            }

            if ($section->exists && ($section->grade !== (int) $data['grade'] || $section->academic_year_id !== $year->id)) {
                $hasWork = DB::table('class_post_section')->join('class_posts', 'class_posts.id', '=', 'class_post_section.class_post_id')
                    ->where('school_id', $school->id)->where('section_id', $id)->whereNotNull('subject_id')->exists();
                if ($hasWork || DB::table('forum_posts')->where('school_id', $school->id)->where('section_id', $id)->exists()) {
                    throw ValidationException::withMessages(['grade' => 'This section has subject work or discussions. Create a new section for a different grade or year.']);
                }
            }

            $school->sections()->save($section->fill($data));

            return 'Section saved.';
        });
    }

    public function deleteSection(Request $request, int $id): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($id) {
            $section = $school->sections()->findOrFail($id);
            if ($this->hasMembers($section)) {
                throw ValidationException::withMessages(['section' => 'Remove all teachers and students before deleting this section.']);
            }
            $section->delete();

            return 'Section deleted.';
        });
    }

    public function candidates(Request $request, int $id): JsonResponse
    {
        $schoolId = $request->user()->school_id;
        $section = Section::where('school_id', $schoolId)->findOrFail($id);
        $data = $request->validate([
            'role' => 'required|in:student,teacher',
            'search' => 'nullable|string|max:100',
            'page' => 'sometimes|integer|min:1',
        ]);
        $role = $data['role'];
        $table = $role === 'student' ? 'enrollments' : 'section_teacher';
        $query = User::where('users.school_id', $schoolId)->where('users.role', $role)
            ->leftJoin($table.' as membership', fn ($join) => $join
                ->on('membership.'.$role.'_id', '=', 'users.id')->where('membership.section_id', $id))
            ->where(fn ($q) => $q->where('users.active', true)->orWhereNotNull('membership.section_id'));

        if ($role === 'student') {
            $query->whereNotIn('users.id', DB::table('enrollments')
                ->join('sections', 'sections.id', '=', 'enrollments.section_id')
                ->where('sections.school_id', $schoolId)->where('sections.id', '!=', $id)
                ->where('sections.academic_year_id', $section->academic_year_id)->select('student_id'));
        }
        $search = trim($data['search'] ?? '');
        if ($search !== '') {
            $like = '%'.mb_strtolower($search).'%';
            $query->where(fn ($q) => $q->whereRaw('lower(users.name) like ?', [$like])->orWhereRaw('lower(users.email) like ?', [$like]));
        }

        $page = $query->select('users.id', 'users.name', 'users.email', 'users.active')
            ->selectRaw('membership.section_id is not null as assigned')->withCasts(['assigned' => 'boolean'])
            ->orderByDesc('assigned')->orderBy('users.name')->orderBy('users.id')->simplePaginate(10);

        return response()->json(['data' => $page->items(), 'hasMore' => $page->hasMorePages()]);
    }

    public function updateRoster(Request $request, int $id): RedirectResponse
    {
        return $this->changeSchool($request, function (School $school) use ($request, $id) {
            $section = $school->sections()->findOrFail($id);
            $data = $request->validate([
                'teacher_ids' => ['present', 'array', 'list'],
                'teacher_ids.*' => ['required', 'integer', 'distinct'],
                'student_ids' => ['present', 'array', 'list'],
                'student_ids.*' => ['required', 'integer', 'distinct'],
                'remove_ids' => [$request->isMethod('patch') ? 'present' : 'prohibited', 'array', 'list'],
                'remove_ids.*' => ['required', 'integer', 'distinct'],
            ]);

            // Prevent a concurrent role change between validation and assignment.
            $remove = $data['remove_ids'] ?? [];
            $add = array_merge($data['teacher_ids'], $data['student_ids']);
            $users = $school->users()
                ->whereIn('id', array_merge($add, $remove))
                ->orderBy('id')->lockForUpdate()->get(['id', 'role', 'active'])->keyBy('id');

            if (array_diff($remove, $users->keys()->all()) || array_intersect($remove, $add)) {
                throw ValidationException::withMessages(['remove_ids' => 'Choose distinct accounts from this school.']);
            }

            $additions = [];
            foreach (['teacher', 'student'] as $role) {
                $key = $role.'_ids';
                $assigned = $section->{$role.'s'}()->whereIn('users.id', $data[$key])->pluck('users.id');
                $additions[$role] = array_diff($data[$key], $assigned->all());

                foreach ($data[$key] as $userId) {
                    $user = $users->get($userId);
                    if (! $user || $user->role !== $role || (! $user->active && ! $assigned->contains($user->id))) {
                        throw ValidationException::withMessages([$key => "Choose active {$role}s from this school."]);
                    }
                }
            }

            if ($school->sections()->whereKeyNot($id)
                ->where('academic_year_id', $section->academic_year_id)
                ->whereHas('enrollments', fn ($query) => $query->whereIn('student_id', $data['student_ids']))
                ->exists()) {
                throw ValidationException::withMessages(['student_ids' => 'A selected student already belongs to another section this year. Remove them there first.']);
            }

            if ($request->isMethod('patch')) {
                foreach ($additions as $role => $ids) {
                    $members = $section->{$role.'s'}();
                    $members->detach($remove);
                    $members->attach($ids);
                }
            } else {
                $section->teachers()->sync($data['teacher_ids']);
                $section->students()->sync($data['student_ids']);
            }

            return 'Class roster saved.';
        });
    }

    private function hasMembers(Section $section): bool
    {
        return $section->enrollments()->exists() || $section->teachers()->exists();
    }
}
