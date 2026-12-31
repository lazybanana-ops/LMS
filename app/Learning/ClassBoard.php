<?php

namespace App\Learning;

use App\Models\AcademicYear;
use App\Models\School;
use App\Models\Section;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder as ModelQuery;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use stdClass;

class ClassBoard
{
    public readonly ?int $year;

    /** @var Collection<int, Section> */
    public readonly Collection $sections;

    public function __construct(private readonly User $viewer)
    {
        abort_unless($viewer->active && $viewer->school_id, 403);
        $this->year = AcademicYear::where('school_id', $viewer->school_id)->where('is_current', true)->value('id');
        $sections = Section::where('school_id', $viewer->school_id)->where('academic_year_id', $this->year);

        $visible = match ($viewer->role) {
            'admin' => $sections,
            'teacher' => $sections->whereHas('teachers', fn ($q) => $q->whereKey($viewer->id)),
            'student' => $sections->whereHas('students', fn ($q) => $q->whereKey($viewer->id)),
            'parent' => $sections->whereHas('students', fn ($q) => $q->where('users.school_id', $viewer->school_id)
                ->where('role', 'student')->where('active', true)
                ->whereHas('parents', fn ($parents) => $parents->whereKey($viewer->id))),
            default => abort(403),
        };
        $this->sections = $visible->orderBy('grade')->orderBy('name')->get(['id', 'grade', 'name']);
    }

    // Recheck membership inside the transaction, coordinated with school and roster edits.
    public static function forWrite(User $viewer): self
    {
        School::whereKey($viewer->school_id)->sharedLock()->firstOrFail();
        $user = User::where('school_id', $viewer->school_id)->where('role', $viewer->role)
            ->where('active', true)->sharedLock()->findOrFail($viewer->id);

        return new self($user);
    }

    /** @return ModelQuery<Subject> */
    public function subjects(): ModelQuery
    {
        abort_if($this->viewer->role === 'parent', 403);

        return Subject::where('school_id', $this->viewer->school_id)
            ->when($this->viewer->role !== 'admin', fn ($query) => $query->whereIn('grade', $this->sections->pluck('grade')))
            ->orderBy('grade')->orderBy('name');
    }

    /** @return list<int> */
    public function destinations(?int $subjectId): array
    {
        $sections = $this->sections;
        if ($subjectId !== null) {
            $subject = $this->subjects()->find($subjectId);
            if (! $subject) {
                throw ValidationException::withMessages(['subject_id' => 'Choose a subject for one of your current grades.']);
            }
            $sections = $sections->where('grade', $subject->grade);
        }

        return array_values($sections->map(fn (Section $section) => $section->id)->all());
    }

    // Always apply both the role audience and the roster, even on direct file and quiz URLs.
    public function posts(): Builder
    {
        $posts = DB::table('class_posts')->select('class_posts.*')->where('school_id', $this->viewer->school_id)
            ->where(function (Builder $query) {
                $query->where('school_wide', true);
                if ($this->year) {
                    $query->orWhere(fn (Builder $q) => $q->where('academic_year_id', $this->year)
                        ->whereIn('id', $this->targets()->select('class_post_id')));
                }
            });

        return match ($this->viewer->role) {
            'parent' => $posts->where('kind', 'announcements')->whereIn('audience', ['parents', 'both']),
            'student' => $posts->whereIn('audience', ['students', 'both']),
            'teacher' => $posts->selectSub(DB::table('class_post_section')->selectRaw('count(*)')
                ->whereColumn('class_post_id', 'class_posts.id')
                ->whereNotIn('section_id', $this->sections->modelKeys()), 'other_sections'),
            default => $posts,
        };
    }

    public function targets(): Builder
    {
        return DB::table('class_post_section')->whereIn('section_id', $this->sections->modelKeys());
    }

    public function canRemove(stdClass $post): bool
    {
        return $this->viewer->role === 'admin' || (
            $this->viewer->role === 'teacher' && $post->author_role === 'teacher'
            && $post->author_id === $this->viewer->id && ! $post->school_wide && ! $post->other_sections
        );
    }

    /** @return array<string, mixed> */
    public function feed(Request $request, string $kind, ?Subject $subject = null): array
    {
        abort_if($this->viewer->role === 'parent' && $kind !== 'announcements', 403);
        $filter = $request->validate(['section' => 'sometimes|integer|min:1']);
        $section = isset($filter['section']) ? (int) $filter['section'] : null;
        $sections = $subject ? $this->sections->where('grade', $subject->grade)->values() : $this->sections;
        abort_if($section && ! $sections->contains('id', $section), 404);

        $query = $this->posts();
        if ($subject) {
            $query->where('subject_id', $subject->id)->whereIn('kind', ['materials', 'quizzes'])
                ->whereIn('id', $this->targets()->whereIn('section_id', $sections->modelKeys())->select('class_post_id'));
        } else {
            $query->where('kind', $kind);
        }

        $page = $query
            ->when($section, fn (Builder $q) => $q->whereIn('id', $this->targets()
                ->where('section_id', $section)->select('class_post_id')))
            ->addSelect(['author' => User::select('name')->where('school_id', $this->viewer->school_id)
                ->whereColumn('users.id', 'class_posts.author_id')])
            ->latest('id')->simplePaginate(10)->withQueryString();

        $ids = array_column($page->items(), 'id');
        $targets = $this->targets()->whereIn('class_post_id', $ids)->get()->groupBy('class_post_id');
        $quizPosts = array_filter($page->items(), fn ($post) => $post->kind === 'quizzes');
        $quizzes = $quizPosts ? $this->quizzes($quizPosts, $section) : [];
        $posts = [];
        foreach ($page->items() as $post) {
            $files = json_decode($post->attachments, true, flags: JSON_THROW_ON_ERROR);
            $posts[] = [
                'id' => $post->id, 'subjectId' => $post->subject_id, 'title' => $post->title, 'message' => $post->message,
                'author' => $post->author, 'role' => $post->author_role,
                'published' => Carbon::parse($post->created_at)->toISOString(),
                'schoolWide' => (bool) $post->school_wide, 'audience' => $post->audience,
                'sectionIds' => ($targets[$post->id] ?? collect())->pluck('section_id'),
                'canRemove' => $this->canRemove($post),
                'files' => array_map(fn ($file) => ['name' => $file['name'], 'size' => $file['size']], $files),
                'quiz' => $quizzes[$post->id] ?? null,
            ];
        }

        return [
            'kind' => $kind, 'sections' => $sections, 'section' => $section, 'posts' => $posts,
            'subjects' => $subject || $kind === 'announcements' ? [] : $this->subjects()->get(['id', 'name', 'grade', 'code']),
            'previous' => $page->previousPageUrl(), 'next' => $page->nextPageUrl(),
        ];
    }

    /**
     * @param  array<int, stdClass>  $posts
     * @return array<int, array<string, mixed>>
     */
    private function quizzes(array $posts, ?int $section): array
    {
        $student = $this->viewer->role === 'student';
        $allowed = array_filter($posts, fn ($post) => $student || $this->viewer->role === 'admin'
            || $post->author_id === $this->viewer->id);
        $scores = DB::table('quiz_submissions as attempts')
            ->whereIn('class_post_id', array_column($allowed, 'id'))
            ->when(! $student, fn (Builder $q) => $q->whereIn('attempts.section_id', $section ? [$section] : $this->sections->modelKeys()));
        if ($student) {
            $mine = $scores->where('student_id', $this->viewer->id)->pluck('score', 'class_post_id');
        } else {
            $results = $scores->join('users', 'users.id', '=', 'attempts.student_id')
                ->join('enrollments as roster', fn ($join) => $join->on('roster.student_id', '=', 'attempts.student_id')
                    ->on('roster.section_id', '=', 'attempts.section_id'))
                ->where('users.school_id', $this->viewer->school_id)->where('users.active', true)->where('users.role', 'student')
                ->orderBy('attempts.section_id')->orderBy('users.name')
                ->get(['class_post_id', 'attempts.section_id', 'users.name', 'score'])->groupBy('class_post_id');
        }

        $quizzes = [];
        foreach ($posts as $index => $post) {
            $questions = json_decode($post->questions, true, flags: JSON_THROW_ON_ERROR);
            $quizzes[$post->id] = [
                'count' => count($questions), 'score' => $mine[$post->id] ?? null,
                'questions' => $student && ! isset($mine[$post->id])
                    ? array_map(fn ($item) => ['prompt' => $item['prompt'], 'choices' => $item['choices']], $questions)
                    : [],
                'results' => ! $student && isset($allowed[$index]) ? ($results[$post->id] ?? []) : null,
            ];
        }

        return $quizzes;
    }
}
