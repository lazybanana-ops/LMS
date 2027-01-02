<?php

namespace App\Http\Controllers;

use App\Learning\ClassBoard;
use App\Learning\ClassGames;
use App\Learning\LearningMaps;
use App\Learning\StudentPet;
use App\Learning\SubjectForum;
use App\Models\AcademicYear;
use App\Models\School;
use App\Models\Section;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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

    public function board(Request $request, string $kind): Response
    {
        $board = new ClassBoard($request->user());

        return $this->page($request, ['board' => $board->feed($request, $kind)]);
    }

    public function games(Request $request, ClassGames $games): Response
    {
        return $this->page($request, ['games' => $games->forViewer($request)]);
    }

    public function pet(Request $request, StudentPet $pet): Response
    {
        return $this->page($request, ['pet' => $pet->forViewer($request->user())]);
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
        $board = new ClassBoard($user);
        $subjects = $board->subjects()->get(['id', 'name', 'grade', 'code']);
        $counts = $board->posts()->select('subject_id', 'kind')->selectRaw('count(*) as total')
            ->whereIn('subject_id', $subjects->modelKeys())->groupBy('subject_id', 'kind')
            ->get()->groupBy('subject_id');
        $threads = DB::table('forum_posts')->where('school_id', $user->school_id)
            ->where('academic_year_id', $board->year)->whereIn('section_id', $board->sections->modelKeys())
            ->whereNull('parent_id')->selectRaw('subject_id, count(*) as total')->groupBy('subject_id')
            ->pluck('total', 'subject_id');

        return $this->page($request, [
            'subjects' => $subjects->map(fn (Subject $subject) => [
                ...$subject->toArray(),
                'materials' => $counts->get($subject->id)?->firstWhere('kind', 'materials')->total ?? 0,
                'quizzes' => $counts->get($subject->id)?->firstWhere('kind', 'quizzes')->total ?? 0,
                'discussions' => $threads[$subject->id] ?? 0,
            ]),
            'sections' => $board->sections->load('teachers:id,name,active')->loadCount('students'),
        ]);
    }

    public function subject(Request $request, int $subject): Response
    {
        $board = new ClassBoard($request->user());
        $course = $board->subjects()->findOrFail($subject);
        $sections = $board->sections->where('grade', $course->grade)->values();
        $data = $request->validate(['view' => 'sometimes|in:work,forum,details', 'section' => 'sometimes|integer|min:1']);
        $section = isset($data['section']) ? (int) $data['section'] : null;
        abort_if($section && ! $sections->contains('id', $section), 404);
        $view = $data['view'] ?? 'work';

        return $this->page($request, [
            'subject' => $course->load('competencies'),
            'sections' => $sections->load('teachers:id,name,active')->loadCount('students'),
            'sectionFilter' => $section,
            'work' => $view === 'work' ? $board->feed($request, 'work', $course) : null,
            'forum' => $view === 'forum' ? (new SubjectForum($board, $course))->feed($request, $section) : null,
        ]);
    }

    public function people(Request $request): Response
    {
        $filters = $request->validate([
            'search' => 'nullable|string|max:100',
            'role' => ['nullable', 'string', Rule::in(User::ROLES)],
            'status' => 'nullable|string|in:active,inactive',
            'verification' => 'nullable|string|in:verified,unverified',
            'sort' => 'sometimes|string|in:id,name,email,role,active',
            'direction' => 'sometimes|string|in:asc,desc',
            'per_page' => 'sometimes|integer|in:10,20,50',
        ]);
        $query = User::where('school_id', $request->user()->school_id)
            ->when($filters['role'] ?? null, fn ($q, $role) => $q->where('role', $role))
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('active', $status === 'active'))
            ->when($filters['verification'] ?? null, fn ($q, $verification) => $verification === 'verified'
                ? $q->whereNotNull('email_verified_at')
                : $q->whereNull('email_verified_at'));

        $search = trim($filters['search'] ?? '');
        if (preg_match('/^#?([0-9]+)$/', $search, $matches)) {
            $query->whereKey($matches[1]);
        } elseif ($search !== '') {
            $like = '%'.mb_strtolower($search).'%';
            $query->where(fn ($q) => $q->whereRaw('lower(name) like ?', [$like])->orWhereRaw('lower(email) like ?', [$like]));
        }

        $filters += ['sort' => 'name', 'direction' => 'asc'];
        $sort = $filters['sort'];
        $people = $query->orderBy($sort, $filters['direction'])
            ->when($sort !== 'id', fn ($q) => $q->orderBy('id'))
            ->paginate((int) ($filters['per_page'] ?? 20), ['id', 'name', 'role', 'email', 'active'])
            ->withQueryString();

        return $this->page($request, ['people' => $people, 'filters' => $filters]);
    }

    public function section(Request $request, int $section): Response
    {
        $user = $request->user();
        abort_unless($user->school_id !== null, 403);
        $class = $this->visibleSections($user)->without('teachers')->with('academicYear')->findOrFail($section);
        $props = [
            'section' => $class,
            'sectionSubjects' => Subject::where('school_id', $user->school_id)
                ->where('grade', $class->grade)->orderBy('name')->get(['id', 'name', 'code']),
        ];
        foreach ($user->role === 'student' ? ['teachers'] : ['teachers', 'students'] as $group) {
            $filters = $request->validate([
                $group.'_page' => 'sometimes|integer|min:1',
                $group.'_sort' => 'sometimes|in:name,active',
                $group.'_direction' => 'sometimes|in:asc,desc',
            ]);
            $members = $class->{$group}()->where('users.school_id', $user->school_id);
            $total = $members->count();
            $page = min((int) ($filters[$group.'_page'] ?? 1), max(1, (int) ceil($total / 20)));
            $sort = $filters[$group.'_sort'] ?? 'name';
            $direction = $filters[$group.'_direction'] ?? 'asc';
            $class->setRelation($group, $members->orderBy('users.'.$sort, $direction)
                ->orderBy('users.id')->forPage($page, 20)->get(['users.id', 'users.name', 'users.active']));
            $class->setAttribute($group.'_count', $total);
            $class->setAttribute($group.'_view', compact('page', 'sort', 'direction'));
        }

        return $this->page($request, $props);
    }
}
