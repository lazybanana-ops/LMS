<?php

namespace App\Http\Controllers;

use App\Learning\LearningMaps;
use App\Models\AcademicYear;
use App\Models\School;
use App\Models\Section;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CampusController extends Controller
{
    /** @return Builder<Section> */
    private function visibleSections(User $user): Builder
    {
        $query = Section::where('school_id', $user->school_id)->with('teachers:id,name,active');

        return match ($user->role) {
            'teacher' => $query->whereHas('teachers', fn ($q) => $q->whereKey($user->id)),
            'student' => $query->whereHas('students', fn ($q) => $q->whereKey($user->id)),
            'admin' => $query,
            default => abort(403),
        };
    }

    /** @param array<string,mixed> $props */
    private function page(Request $request, array $props = []): Response
    {
        $user = $request->user();

        return Inertia::render('dashboard', [
            'screen' => $request->route()?->getName(),
            'school' => School::find($user->school_id),
            'success' => $request->session()->get('success'),
            ...$props,
        ]);
    }

    public function overview(Request $request, LearningMaps $maps): Response
    {
        $user = $request->user();
        if (! $user->school_id) {
            return $this->page($request);
        }

        if ($user->role === 'parent') {
            return $this->maps($request, $maps);
        }

        $props = $this->classList($user);
        if ($user->role === 'admin') {
            $props['subjectCount'] = Subject::where('school_id', $user->school_id)->count();
            $props['counts'] = User::where('school_id', $user->school_id)
                ->where('active', true)
                ->selectRaw('role, count(*) as total')
                ->groupBy('role')
                ->pluck('total', 'role');
        }

        return $this->page($request, $props);
    }

    public function maps(Request $request, LearningMaps $maps): Response
    {
        return $this->page($request, ['learning' => $maps->forViewer($request)]);
    }

    public function school(Request $request): Response
    {
        return $this->page($request);
    }

    public function calendar(Request $request): Response
    {
        return $this->page($request, ['years' => $this->years($request->user())]);
    }

    public function sectionList(Request $request): Response
    {
        return $this->page($request, $this->classList($request->user()));
    }

    /** @return Collection<int, AcademicYear> */
    private function years(User $user): Collection
    {
        return AcademicYear::where('school_id', $user->school_id)
            ->with(['gradingPeriods' => fn ($query) => $query->orderBy('starts_on')])
            ->orderByDesc('starts_on')->get();
    }

    /** @return array<string, mixed> */
    private function classList(User $user): array
    {
        return [
            'years' => $this->years($user),
            'sections' => $this->visibleSections($user)
                ->withCount('students')->orderBy('grade')->orderBy('name')->get(),
        ];
    }

    public function subjects(Request $request): Response
    {
        $user = $request->user();
        $subjects = Subject::where('school_id', $user->school_id);
        if ($user->role !== 'admin') {
            $subjects->whereIn('grade', $this->visibleSections($user)->select('grade'));
        }

        return $this->page($request, [
            'subjects' => $subjects->with('competencies')->orderBy('grade')->orderBy('name')->get(),
        ]);
    }

    public function people(Request $request): Response
    {
        $request->validate(['search' => 'nullable|string|max:100', 'role' => ['nullable', 'string', Rule::in(User::ROLES)]]);
        $people = User::where('school_id', $request->user()->school_id)
            ->when($request->filled('role'), fn ($q) => $q->where('role', $request->input('role')))
            ->when($request->filled('search'), function ($query) use ($request) {
                $like = '%'.mb_strtolower(trim($request->input('search'))).'%';
                $query->where(fn ($q) => $q->whereRaw('lower(name) like ?', [$like])->orWhereRaw('lower(email) like ?', [$like]));
            })
            ->orderBy('name')->orderBy('id')->paginate(20, ['id', 'name', 'role', 'email', 'active'])->withQueryString();

        return $this->page($request, ['people' => $people, 'filters' => $request->only('search', 'role')]);
    }

    public function section(Request $request, int $section): Response
    {
        $user = $request->user();
        abort_unless($user->school_id !== null, 403);
        $class = $this->visibleSections($user)->with('academicYear')->findOrFail($section);
        $props = ['section' => $class];
        if ($user->role !== 'student') {
            $class->load(['students' => fn ($q) => $q->select('users.id', 'users.name', 'users.active')->orderBy('name')]);
        }
        if ($user->role === 'admin') {
            $props['candidates'] = User::where('school_id', $user->school_id)
                ->whereIn('role', ['teacher', 'student'])->orderBy('name')->get(['id', 'name', 'role', 'active', 'email']);
        }

        return $this->page($request, $props);
    }
}
