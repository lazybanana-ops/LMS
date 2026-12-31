<?php

namespace App\Learning;

use App\Models\Subject;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use stdClass;

class SubjectForum
{
    public function __construct(private readonly ClassBoard $board, public readonly Subject $subject) {}

    public function posts(): Builder
    {
        return DB::table('forum_posts')->where('school_id', $this->subject->school_id)
            ->where('academic_year_id', $this->board->year)->where('subject_id', $this->subject->id)
            ->whereIn('section_id', $this->board->sections->where('grade', $this->subject->grade)->modelKeys());
    }

    private function messages(int $viewerId, ?int $section): Builder
    {
        $votes = DB::table('forum_votes')->whereColumn('post_id', 'forum_posts.id');

        return $this->posts()->when($section, fn (Builder $query) => $query->where('section_id', $section))
            ->select(['id', 'section_id', 'title', 'message', 'rich_body', 'created_at', 'author_role', 'reply_to_id'])
            ->selectSub(User::select('name')->where('school_id', $this->subject->school_id)
                ->whereColumn('users.id', 'forum_posts.author_id'), 'author')
            ->selectSub((clone $votes)->selectRaw('coalesce(sum(value), 0)'), 'score')
            ->selectSub($votes->select('value')->where('user_id', $viewerId), 'my_vote')
            ->selectSub(DB::table('forum_posts as replies')->selectRaw('count(*)')
                ->whereColumn('replies.school_id', 'forum_posts.school_id')
                ->whereColumn('replies.subject_id', 'forum_posts.subject_id')
                ->whereColumn('replies.section_id', 'forum_posts.section_id')
                ->whereColumn('replies.academic_year_id', 'forum_posts.academic_year_id')
                ->where(function (Builder $query) {
                    $query->whereColumn('replies.parent_id', 'forum_posts.id')
                        ->orWhereColumn('replies.reply_to_id', 'forum_posts.id');
                }), 'reply_count');
    }

    /** @return array<string, mixed> */
    private function format(stdClass $post): array
    {
        return [
            'id' => $post->id, 'sectionId' => $post->section_id, 'title' => $post->title,
            'message' => $post->message, 'author' => $post->author, 'role' => $post->author_role,
            'body' => $post->rich_body ? json_decode($post->rich_body, true, flags: JSON_THROW_ON_ERROR) : null,
            'published' => Carbon::parse($post->created_at)->toISOString(),
            'score' => (int) $post->score, 'vote' => (int) $post->my_vote,
            'replies' => (int) $post->reply_count, 'replyToId' => $post->reply_to_id,
        ];
    }

    /** @return array<string, mixed> */
    public function feed(Request $request, ?int $section): array
    {
        $filter = $request->validate([
            'thread' => 'sometimes|integer|min:1', 'comment' => 'sometimes|integer|min:1',
            'sort' => 'sometimes|in:new,top,discussed',
        ]);
        $sort = $filter['sort'] ?? 'new';
        $posts = $this->messages($request->user()->id, $section);
        $stats = $this->posts()->when($section, fn (Builder $query) => $query->where('section_id', $section))
            ->selectRaw('count(*) as total, count(parent_id) as comments')->firstOrFail();
        $thread = null;
        $comment = null;
        $children = [];
        if (isset($filter['thread'])) {
            $thread = (clone $posts)->whereNull('parent_id')->where('id', $filter['thread'])->firstOrFail();
            $posts->where('parent_id', $thread->id)->where('section_id', $thread->section_id);
            if (isset($filter['comment'])) {
                $comment = (clone $posts)->where('id', $filter['comment'])->firstOrFail();
            }
            $page = (clone $posts)->where('reply_to_id', $comment?->id)->latest('id')->simplePaginate(10)->withQueryString();
            // Preview a few replies per visible comment. Longer branches have their own paginated view.
            $parents = array_column(array_filter($page->items(), fn ($post) => $post->reply_count > 0), 'id');
            if ($parents) {
                $preview = $posts->whereIn('reply_to_id', $parents)
                    ->selectRaw('row_number() over (partition by reply_to_id order by id desc) as reply_position');
                foreach (DB::query()->fromSub($preview, 'preview')->where('reply_position', '<=', 3)->latest('id')->get() as $reply) {
                    $children[$reply->reply_to_id][] = $this->format($reply);
                }
            }
        } else {
            abort_if(isset($filter['comment']), 404);
            $posts->whereNull('parent_id');
            if ($sort !== 'new') {
                $posts->orderByDesc($sort === 'top' ? 'score' : 'reply_count');
            }
            $page = $posts->latest('id')->simplePaginate(10)->withQueryString();
        }

        return [
            'sort' => $sort, 'discussions' => $stats->total - $stats->comments, 'comments' => $stats->comments,
            'thread' => $thread ? $this->format($thread) : null, 'comment' => $comment ? $this->format($comment) : null,
            'posts' => array_map(fn (stdClass $post) => $this->format($post) + ['children' => $children[$post->id] ?? []], $page->items()),
            'previous' => $page->previousPageUrl(), 'next' => $page->nextPageUrl(),
        ];
    }
}
