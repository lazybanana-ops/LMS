<?php

namespace App\Http\Controllers;

use App\Learning\ClassBoard;
use App\Learning\ForumDocument;
use App\Learning\SubjectForum;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ForumController extends Controller
{
    public function store(Request $request, int $subject): RedirectResponse
    {
        return $this->publish($request, $subject, null);
    }

    public function reply(Request $request, int $subject, int $thread): RedirectResponse
    {
        return $this->publish($request, $subject, $thread);
    }

    private function publish(Request $request, int $subject, ?int $thread): RedirectResponse
    {
        $viewer = $request->user();
        abort_unless(in_array($viewer->role, ['teacher', 'student'], true), 403);
        $data = $request->validate([
            'title' => $thread !== null ? 'missing' : 'required|string|max:150',
            'section_id' => $thread !== null ? 'missing' : 'required|integer|min:1',
            'message' => 'required_without:document|string|max:5000',
            'document' => 'sometimes|required|string|max:120000',
            'reply_to_id' => $thread !== null ? 'sometimes|integer|min:1' : 'missing',
        ]);
        $body = isset($data['document']) ? (new ForumDocument)->parse($data['document']) : ['message' => $data['message']];
        $id = DB::transaction(function () use ($viewer, $subject, $thread, $data, $body) {
            $board = ClassBoard::forWrite($viewer);
            $course = $board->subjects()->findOrFail($subject);
            if ($thread !== null) {
                $forum = new SubjectForum($board, $course);
                $parent = $forum->posts()->whereNull('parent_id')
                    ->where('id', $thread)->lockForUpdate()->firstOrFail();
                $section = $parent->section_id;
                if (isset($data['reply_to_id'])) {
                    $forum->posts()->where('parent_id', $thread)->where('section_id', $section)
                        ->where('id', $data['reply_to_id'])->lockForUpdate()->firstOrFail();
                }
            } else {
                $section = (int) $data['section_id'];
                abort_unless($board->sections->where('grade', $course->grade)->contains('id', $section), 404);
            }

            return DB::table('forum_posts')->insertGetId([
                'school_id' => $viewer->school_id, 'academic_year_id' => $board->year,
                'subject_id' => $course->id, 'section_id' => $section, 'parent_id' => $thread,
                'author_id' => $viewer->id, 'author_role' => $viewer->role,
                'reply_to_id' => $data['reply_to_id'] ?? null,
                'title' => $data['title'] ?? null, ...$body, 'created_at' => now(),
            ]);
        });

        return to_route('subject', [
            'subject' => $subject, 'view' => 'forum', 'thread' => $thread ?? $id, 'comment' => $data['reply_to_id'] ?? null,
        ])
            ->with('success', $thread ? 'Reply posted.' : 'Discussion started.');
    }

    public function vote(Request $request, int $subject, int $post): RedirectResponse
    {
        $viewer = $request->user();
        abort_unless(in_array($viewer->role, ['teacher', 'student'], true), 403);
        $value = (int) $request->validate(['value' => 'required|integer|in:-1,0,1'])['value'];
        DB::transaction(function () use ($viewer, $subject, $post, $value) {
            $board = ClassBoard::forWrite($viewer);
            $forum = new SubjectForum($board, $board->subjects()->findOrFail($subject));
            $forum->posts()->where('id', $post)->lockForUpdate()->firstOrFail();
            $key = ['post_id' => $post, 'user_id' => $viewer->id];
            if ($value === 0) {
                DB::table('forum_votes')->where($key)->delete();
            } else {
                DB::table('forum_votes')->updateOrInsert($key, ['value' => $value]);
            }
        });

        return back();
    }

    public function destroy(Request $request, int $subject, int $post): RedirectResponse
    {
        $viewer = $request->user();
        abort_unless(in_array($viewer->role, ['admin', 'teacher'], true), 403);
        $thread = DB::transaction(function () use ($viewer, $subject, $post) {
            $board = ClassBoard::forWrite($viewer);
            $forum = new SubjectForum($board, $board->subjects()->findOrFail($subject));
            $query = $forum->posts()->where('id', $post);
            $item = $query->lockForUpdate()->firstOrFail();
            $query->delete();

            return $item->parent_id;
        });

        return to_route('subject', ['subject' => $subject, 'view' => 'forum', 'thread' => $thread])
            ->with('success', $thread ? 'Reply deleted.' : 'Discussion deleted.');
    }
}
