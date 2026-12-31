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
            'sort' => 'sometimes|string|in:name,email,role,active',
            'direction' => 'sometimes|string|in:asc,desc',
            'per_page' => 'sometimes|integer|in:10,20,50',
        ]);
        $people = User::where('school_id', $request->user()->school_id)
            ->when($request->filled('role'), fn ($q) => $q->where('role', $request->input('role')))
            ->when($request->filled('search'), function ($query) use ($request) {
                $like = '%'.mb_strtolower(trim($request->input('search'))).'%';
                $query->where(fn ($q) => $q->whereRaw('lower(name) like ?', [$like])->orWhereRaw('lower(email) like ?', [$like]));
            })
            ->orderBy($filters['sort'] ?? 'name', $filters['direction'] ?? 'asc')
            ->orderBy('id')
            ->paginate((int) ($filters['per_page'] ?? 20), ['id', 'name', 'role', 'email', 'active'])
            ->withQueryString();

        return $this->page($request, ['people' => $people, 'filters' => $filters]);
    }

    public function section(Request $request, int $section): Response
    {
        $user = $request->user();
        abort_unless($user->school_id !== null, 403);
        $class = $this->visibleSections($user)->with('academicYear')->findOrFail($section);
        $props = [
            'section' => $class,
            'sectionSubjects' => Subject::where('school_id', $user->school_id)
                ->where('grade', $class->grade)->orderBy('name')->get(['id', 'name', 'code']),
        ];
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
