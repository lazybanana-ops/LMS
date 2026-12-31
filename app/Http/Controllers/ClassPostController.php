<?php

namespace App\Http\Controllers;

use App\Http\Requests\PublishPostRequest;
use App\Learning\ClassBoard;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ClassPostController extends Controller
{
    public function store(PublishPostRequest $request, string $kind): RedirectResponse
    {
        $viewer = $request->user();
        $data = $request->validated();
        $files = [];
        try {
            DB::transaction(function () use ($viewer, $kind, $data, &$files) {
                $board = ClassBoard::forWrite($viewer);
                $schoolWide = $data['destination'] === 'school';
                $subjectId = isset($data['subject_id']) ? (int) $data['subject_id'] : null;
                $available = $board->destinations($subjectId);
                $ids = match ($data['destination']) {
                    'school' => [],
                    'all' => $available,
                    'sections' => array_map('intval', $data['section_ids']),
                    default => abort(422),
                };
                if (! $schoolWide && (! $ids || array_diff($ids, $available))) {
                    throw ValidationException::withMessages(['section_ids' => $subjectId
                        ? 'Choose current sections that take this subject.' : 'Choose only your current sections.']);
                }

                foreach ($data['files'] ?? [] as $file) {
                    $path = $file->store('class-posts/'.$viewer->school_id, 'local');
                    if (! $path) {
                        throw ValidationException::withMessages(['files' => 'The upload failed. Please try again.']);
                    }
                    $files[] = [
                        'path' => $path, 'size' => $file->getSize(),
                        'name' => preg_replace('/[\x00-\x1F\x7F]/', '', $file->getClientOriginalName()),
                    ];
                }

                $id = DB::table('class_posts')->insertGetId([
                    'school_id' => $viewer->school_id, 'author_id' => $viewer->id, 'author_role' => $viewer->role,
                    'subject_id' => $subjectId,
                    'kind' => $kind, 'audience' => $kind === 'announcements' ? $data['audience'] : 'students',
                    'school_wide' => $schoolWide, 'academic_year_id' => $schoolWide ? null : $board->year,
                    'title' => $data['title'], 'message' => $data['message'] ?? null,
                    'attachments' => json_encode($files, JSON_THROW_ON_ERROR),
                    'questions' => json_encode($data['questions'] ?? [], JSON_THROW_ON_ERROR),
                    'created_at' => now(), 'updated_at' => now(),
                ]);
                DB::table('class_post_section')->insert(array_map(fn ($section) => [
                    'class_post_id' => $id, 'section_id' => $section,
                ], $ids));
            });
        } catch (Throwable $error) {
            Storage::disk('local')->delete(array_column($files, 'path'));
            throw $error;
        }

        $filter = $data['destination'] === 'sections' && count($data['section_ids']) === 1
            ? ['section' => $data['section_ids'][0]] : [];

        $response = isset($data['subject_id']) && $request->boolean('from_subject')
            ? to_route('subject', ['subject' => $data['subject_id'], ...$filter])
            : to_route($kind, $filter);

        return $response->with('success', match ($kind) {
            'announcements' => 'Announcement posted.',
            'materials' => 'Class materials posted.',
            'quizzes' => 'Quiz published.',
            default => abort(404),
        });
    }

    public function assignSubject(Request $request, int $post): RedirectResponse
    {
        $viewer = $request->user();
        abort_unless($viewer->role === 'teacher', 403);
        $data = $request->validate(['subject_id' => 'required|integer|min:1']);
        DB::transaction(function () use ($viewer, $post, $data) {
            $board = ClassBoard::forWrite($viewer);
            $item = $board->posts()->whereIn('kind', ['materials', 'quizzes'])->where('id', $post)
                ->lockForUpdate()->firstOrFail();
            abort_unless($board->canRemove($item), 403);
            $allowed = $board->destinations((int) $data['subject_id']);
            $targets = $board->targets()->where('class_post_id', $post)->pluck('section_id')->all();
            if (array_diff($targets, $allowed)) {
                throw ValidationException::withMessages(['subject_id' => 'Choose a subject taught in every section on this post.']);
            }
            DB::table('class_posts')->where('school_id', $viewer->school_id)->where('id', $post)
                ->update(['subject_id' => $data['subject_id'], 'updated_at' => now()]);
        });

        return back()->with('success', 'Subject assigned.');
    }

    public function download(Request $request, int $post, int $index): StreamedResponse
    {
        $item = (new ClassBoard($request->user()))->posts()->where('id', $post)->firstOrFail();
        $file = json_decode($item->attachments, true, flags: JSON_THROW_ON_ERROR)[$index] ?? abort(404);
        $disk = Storage::disk('local');
        abort_unless($disk->exists($file['path']), 404);

        return $disk->download($file['path'], $file['name'], [
            'Content-Type' => 'application/octet-stream', 'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function destroy(Request $request, int $post): RedirectResponse
    {
        $viewer = $request->user();
        abort_unless(in_array($viewer->role, ['admin', 'teacher'], true), 403);
        $files = DB::transaction(function () use ($viewer, $post) {
            $board = ClassBoard::forWrite($viewer);
            $item = $board->posts()->where('id', $post)->lockForUpdate()->firstOrFail();
            abort_unless($board->canRemove($item), 403);
            DB::table('class_posts')->where('school_id', $viewer->school_id)->where('id', $post)->delete();

            return json_decode($item->attachments, true, flags: JSON_THROW_ON_ERROR);
        });
        Storage::disk('local')->delete(array_column($files, 'path'));

        return back()->with('success', 'Post deleted.');
    }

    public function submit(Request $request, int $quiz): RedirectResponse
    {
        $student = $request->user();
        abort_unless($student->role === 'student', 403);

        $result = DB::transaction(function () use ($student, $quiz, $request) {
            $board = ClassBoard::forWrite($student);
            $item = $board->posts()->where('kind', 'quizzes')->where('id', $quiz)->lockForUpdate()->firstOrFail();
            $section = $board->targets()->where('class_post_id', $quiz)->firstOrFail();
            $questions = json_decode($item->questions, true, flags: JSON_THROW_ON_ERROR);
            $count = count($questions);
            $answers = $request->validate([
                'answers' => "required|array|list|size:$count",
                'answers.*' => 'required|integer|between:0,3',
            ], ['answers.*.required' => 'Answer every question before submitting.'])['answers'];

            $attempt = ['class_post_id' => $quiz, 'student_id' => $student->id];
            if (DB::table('quiz_submissions')->where($attempt)->exists()) {
                throw ValidationException::withMessages(['answers' => 'You already submitted this quiz.']);
            }
            $score = 0;
            foreach ($questions as $index => $question) {
                $answer = (int) $answers[$index];
                if (! isset($question['choices'][$answer])) {
                    throw ValidationException::withMessages(['answers' => 'Choose one of the listed answers.']);
                }
                if ($answer === (int) $question['answer']) {
                    $score++;
                }
            }
            DB::table('quiz_submissions')->insert([
                ...$attempt, 'section_id' => $section->section_id, 'score' => $score, 'submitted_at' => now(),
            ]);

            return "Quiz submitted. You scored $score out of $count.";
        });

        return back()->with('success', $result);
    }
}
