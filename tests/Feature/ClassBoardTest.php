<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ClassBoardTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private Section $maple;

    private Section $birch;

    private Section $other;

    private User $admin;

    private User $teacher;

    private User $student;

    private User $parent;

    private const NOTICE = ['title' => 'Class trip', 'message' => 'Bring lunch.', 'destination' => 'all', 'audience' => 'both'];

    private const QUIZ = [
        'title' => 'Practice', 'destination' => 'all',
        'questions' => [
            ['prompt' => '2 + 1', 'choices' => ['3', '4'], 'answer' => 0],
            ['prompt' => '3 + 2', 'choices' => ['2', '4', '5'], 'answer' => 2],
        ],
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->school = School::create(['name' => 'North Elementary']);
        $year = $this->school->academicYears()->create([
            'name' => '2026', 'starts_on' => '2026-01-01', 'ends_on' => '2026-12-31', 'is_current' => true,
        ]);
        foreach (['maple', 'birch', 'other'] as $name) {
            $this->{$name} = $this->school->sections()->create(['grade' => 3, 'name' => $name, 'academic_year_id' => $year->id]);
        }
        $this->admin = $this->member('admin');
        $this->teacher = $this->member('teacher');
        $this->student = $this->member('student');
        $this->parent = $this->member('parent');
        $this->parent->children()->attach($this->student);
        $this->maple->students()->attach($this->student);
        $this->maple->teachers()->attach($this->teacher);
        $this->birch->teachers()->attach($this->teacher);
    }

    private function member(string $role): User
    {
        return User::factory()->create(['school_id' => $this->school->id, 'role' => $role]);
    }

    private function file(): UploadedFile
    {
        return UploadedFile::fake()->create('notes.pdf', 100, 'application/pdf');
    }

    public function test_subject_cards_and_combined_work_follow_grade_and_roster(): void
    {
        $math = $this->school->subjects()->create(['grade' => 3, 'name' => 'Math', 'code' => 'M3']);
        $reading = $this->school->subjects()->create(['grade' => 3, 'name' => 'Reading', 'code' => 'R3']);
        $four = $this->school->subjects()->create(['grade' => 4, 'name' => 'Math', 'code' => 'M4']);
        $this->other->update(['grade' => 4]);
        $this->other->teachers()->attach($this->teacher);
        $path = "/subjects/{$math->id}";
        $this->actingAs($this->teacher)->post('/quizzes', ['subject_id' => $math->id, 'from_subject' => true] + self::QUIZ)
            ->assertSessionHasNoErrors()->assertRedirect($path);
        $this->assertDatabaseCount('class_post_section', 2);
        $quiz = DB::table('class_posts')->value('id');
        $this->post('/materials', [
            'subject_id' => $math->id, 'destination' => 'sections', 'section_ids' => [$this->maple->id], 'title' => 'Slides',
            'files' => [UploadedFile::fake()->create('slides.pptx', 120, 'application/vnd.openxmlformats-officedocument.presentationml.presentation')],
        ])->assertSessionHasNoErrors();
        $slides = DB::table('class_posts')->max('id');
        $this->post('/quizzes', ['subject_id' => $reading->id] + self::QUIZ)->assertSessionHasNoErrors();
        $this->post('/quizzes', ['subject_id' => $math->id, 'destination' => 'sections', 'section_ids' => [$this->birch->id]] + self::QUIZ)
            ->assertSessionHasNoErrors();
        $this->actingAs($this->student)->get('/subjects')->assertInertia(fn (Assert $page) => $page->has('subjects', 2)
            ->where('subjects.0.materials', 1)->where('subjects.0.quizzes', 1)->where('subjects.1.quizzes', 1));
        $this->get($path)->assertInertia(fn (Assert $page) => $page->has('work.posts', 2)
            ->where('work.posts.0.files.0.name', 'slides.pptx')->missing('work.posts.0.files.0.path')
            ->where('work.posts.1.author', $this->teacher->name)->missing('work.posts.1.quiz.questions.0.answer')
            ->where('work.posts.1.quiz.results', null));
        $this->get("/class-posts/$slides/files/0")->assertDownload('slides.pptx');
        $this->post("/quizzes/$quiz/submit", ['answers' => [0, 2]])->assertSessionHasNoErrors();
        $this->get($path)->assertInertia(fn (Assert $page) => $page->where('work.posts.1.quiz.score', 2));
        $this->get($path.'?section='.$this->birch->id)->assertNotFound();
        $this->get('/subjects/'.$four->id)->assertNotFound();
        $this->actingAs($this->parent)->get($path)->assertForbidden();
        $this->actingAs($this->teacher)->get($path.'?section='.$this->maple->id)
            ->assertInertia(fn (Assert $page) => $page->where('work.posts.1.quiz.results.0.score', 2));
        $this->get($path.'?section='.$this->other->id)->assertNotFound();
        $this->actingAs($this->admin)->delete($path)->assertSessionHasErrors('subject');
    }

    public function test_only_author_can_assign_a_matching_subject_without_changing_the_audience(): void
    {
        $math = $this->school->subjects()->create(['grade' => 3, 'name' => 'Math', 'code' => 'M3']);
        $other = School::create(['name' => 'West'])->subjects()->create(['grade' => 3, 'name' => 'Math', 'code' => 'M3']);
        $grade = $this->school->subjects()->create(['grade' => 4, 'name' => 'Science', 'code' => 'SCI']);
        $this->actingAs($this->teacher)->post('/quizzes', self::QUIZ)->assertSessionHasNoErrors();
        $url = '/class-posts/'.DB::table('class_posts')->value('id').'/subject';
        $this->get('/subjects/'.$math->id)->assertInertia(fn (Assert $page) => $page->has('work.posts', 0));
        foreach ([$other, $grade] as $subject) {
            $this->get('/subjects/'.$subject->id)->assertNotFound();
            $this->patch($url, ['subject_id' => $subject->id])->assertSessionHasErrors('subject_id');
            $this->post('/quizzes', ['subject_id' => $subject->id] + self::QUIZ)->assertSessionHasErrors('subject_id');
        }
        $this->other->update(['grade' => 4]);
        $this->other->teachers()->attach($this->teacher);
        $this->post('/quizzes', ['destination' => 'sections', 'section_ids' => [$this->maple->id], 'subject_id' => $grade->id] + self::QUIZ)
            ->assertSessionHasErrors('section_ids');
        $this->patch($url, ['subject_id' => $grade->id])->assertSessionHasErrors('subject_id');
        $this->post('/announcements', ['subject_id' => $math->id] + self::NOTICE)->assertSessionHasErrors('subject_id');
        $this->maple->teachers()->attach($peer = $this->member('teacher'));
        foreach ([$peer, $this->student, $this->admin, $this->parent] as $viewer) {
            $this->actingAs($viewer)->patch($url, ['subject_id' => $math->id])->assertForbidden();
        }
        $this->actingAs($this->teacher)->patch($url, ['subject_id' => $math->id])->assertSessionHasNoErrors();
        $this->actingAs($this->student)->get('/subjects/'.$math->id)->assertInertia(fn (Assert $page) => $page->has('work.posts', 1));
        $this->assertDatabaseCount('class_post_section', 2);
    }

    public function test_forum_threads_and_replies_are_private_to_the_current_subject_and_section(): void
    {
        $math = $this->school->subjects()->create(['grade' => 3, 'name' => 'Math', 'code' => 'M3']);
        $reading = $this->school->subjects()->create(['grade' => 3, 'name' => 'Reading', 'code' => 'R3']);
        $url = '/subjects/'.$math->id;
        $topic = ['section_id' => $this->maple->id, 'title' => 'Fractions', 'message' => 'What is a half?'];
        $this->actingAs($this->student)->post("$url/forum", ['section_id' => $this->birch->id] + $topic)->assertNotFound();
        $this->post("$url/forum", ['message' => '   '] + $topic)->assertSessionHasErrors('message');
        $this->post("$url/forum", $topic)->assertSessionHasNoErrors();
        $id = DB::table('forum_posts')->sole()->id;
        $thread = "$url?view=forum&thread=$id";
        $reply = "$url/forum/$id/replies";
        $this->actingAs($this->teacher)->post($reply, ['message' => 'One of two equal parts.'])->assertRedirect($thread);
        $replyId = DB::table('forum_posts')->max('id');
        $this->post("$url/forum/$replyId/replies", ['message' => 'Nested'])->assertNotFound();
        $this->post('/subjects/'.$reading->id."/forum/$id/replies", ['message' => 'Other subject'])->assertNotFound();
        $this->get($thread.'&section='.$this->birch->id)->assertNotFound();
        $this->actingAs($this->student)->get($thread)->assertInertia(fn (Assert $page) => $page
            ->where('forum.thread.author', $this->student->name)->where('forum.posts.0.role', 'teacher')
            ->where('forum.posts.0.message', 'One of two equal parts.')->missing('forum.posts.0.author_id'));
        $this->post($reply, ['message' => 'Thank you!'])->assertSessionHasNoErrors();
        $this->get("$url?view=forum")->assertInertia(fn (Assert $page) => $page->where('forum.posts.0.replies', 2));
        $this->delete("$url/forum/$id")->assertForbidden();
        $this->birch->students()->attach($peer = $this->member('student'));
        $this->actingAs($peer)->get("$url?view=forum")->assertInertia(fn (Assert $page) => $page->has('forum.posts', 0));
        $this->get('/subjects')->assertInertia(fn (Assert $page) => $page->where('subjects.0.discussions', 0));
        $this->get($thread)->assertNotFound();
        $this->post($reply, ['message' => 'Hello'])->assertNotFound();
        $this->actingAs($this->parent)->get($thread)->assertForbidden();
        $this->post("$url/forum", $topic)->assertForbidden();
        $this->actingAs($this->admin)->get($thread)->assertOk();
        $this->post($reply, ['message' => 'Hello'])->assertForbidden();
        $outsider = User::factory()->create(['role' => 'admin', 'school_id' => School::create(['name' => 'West'])->id]);
        $this->actingAs($outsider)->get($thread)->assertNotFound();
        $this->delete("$url/forum/$id")->assertNotFound();
        $this->maple->teachers()->detach();
        $this->actingAs($this->teacher)->delete("$url/forum/$id")->assertNotFound();
        $this->post($reply, ['message' => 'Hello'])->assertNotFound();
        $this->actingAs($this->admin)->delete("$url/forum/$replyId")->assertRedirect();
        $this->assertDatabaseCount('forum_posts', 2);
        $this->delete("$url/forum/$id")->assertRedirect();
        $this->assertDatabaseCount('forum_posts', 0);
    }

    public function test_forum_rich_text_is_validated_and_preserved_for_both_posts_and_comments(): void
    {
        $course = $this->school->subjects()->create(['grade' => 3, 'name' => 'Math', 'code' => 'M3']);
        $url = '/subjects/'.$course->id;
        $topic = ['title' => 'Fractions', 'section_id' => $this->maple->id];
        $document = fn (array $nodes) => json_encode(['type' => 'doc', 'content' => $nodes], JSON_THROW_ON_ERROR);
        $text = fn (string $value, array $marks = []) => ['type' => 'paragraph', 'content' => [
            ['type' => 'text', 'text' => $value, 'marks' => $marks],
        ]];
        $link = fn (string $url) => ['type' => 'link', 'attrs' => ['href' => $url, 'onclick' => 'untrusted']];
        $this->actingAs($this->teacher);
        foreach ([
            $document([$text('   ')]),
            $document([['type' => 'paragraph']]),
            $document([$text(str_repeat('a', 5001))]),
            $document([$text('Example', [$link('javascript:alert(1)')])]),
            $document([$text('Folder', [$link('file:///')])]),
            $document([$text('Example', [['type' => 'unexpected']])]),
            $document([['type' => 'html', 'text' => 'Unsafe']]),
            'invalid',
        ] as $invalid) {
            $this->post("$url/forum", ['document' => $invalid] + $topic)->assertSessionHasErrors('message');
        }
        $rich = $document([
            $text('Two halves', [['type' => 'bold'], ['type' => 'italic']]),
            ['type' => 'bulletList', 'content' => [['type' => 'listItem', 'content' => [$text('One whole')]]]],
            $text('Read more', [$link('https://example.org/math')]),
        ]);
        $this->post("$url/forum", ['document' => $rich] + $topic)->assertSessionHasNoErrors();
        $thread = DB::table('forum_posts')->sole();
        $this->assertSame("Two halves\nOne whole\nRead more", $thread->message);
        $this->actingAs($this->student)->post("$url/forum/$thread->id/replies", [
            'document' => $document([$text('Slides', [$link('file:///C:/Class/lesson.pptx')])]),
        ])->assertSessionHasErrors('message');
        $this->post("$url/forum/$thread->id/replies", ['document' => $rich])->assertSessionHasNoErrors();
        $this->get("$url?view=forum&thread=$thread->id")->assertInertia(fn (Assert $page) => $page
            ->where('forum.thread.body.content.0.content.0.marks', ['bold', 'italic'])
            ->where('forum.posts.0.body.content.1.type', 'bulletList')
            ->where('forum.posts.0.body.content.2.content.0.href', 'https://example.org/math')
            ->missing('forum.posts.0.body.content.2.content.0.attrs'));
        $this->actingAs($this->parent)->post("$url/forum", ['document' => $rich] + $topic)->assertForbidden();
        $this->assertDatabaseCount('forum_posts', 2);
    }

    public function test_comment_branches_are_bounded_and_cannot_be_moved_between_discussions(): void
    {
        $course = $this->school->subjects()->create(['grade' => 3, 'name' => 'Math', 'code' => 'M3']);
        $url = '/subjects/'.$course->id;
        $topic = ['title' => 'Fractions', 'section_id' => $this->maple->id, 'message' => 'Question'];
        $this->actingAs($this->teacher)->post("$url/forum", $topic);
        $first = DB::table('forum_posts')->sole()->id;
        $this->post("$url/forum", $topic);
        $second = DB::table('forum_posts')->max('id');
        $this->actingAs($this->student)->post("$url/forum/$first/replies", ['message' => 'Example']);
        $parent = DB::table('forum_posts')->max('id');
        $this->post("$url/forum/$second/replies", ['reply_to_id' => $parent, 'message' => 'Wrong thread'])->assertNotFound();
        $this->get("$url?view=forum&thread=$second&comment=$parent")->assertNotFound();
        $this->actingAs($this->teacher);
        for ($i = 1; $i <= 4; $i++) {
            $this->post("$url/forum/$first/replies", ['reply_to_id' => $parent, 'message' => "Answer $i"])
                ->assertRedirect("$url?view=forum&thread=$first&comment=$parent");
        }
        $this->actingAs($this->student)->get("$url?view=forum&thread=$first")->assertInertia(fn (Assert $page) => $page
            ->where('forum.thread.replies', 5)->has('forum.posts', 1)->where('forum.posts.0.replies', 4)
            ->has('forum.posts.0.children', 3)->where('forum.posts.0.children.0.message', 'Answer 4'));
        $this->get("$url?view=forum&thread=$first&comment=$parent")->assertInertia(fn (Assert $page) => $page
            ->where('forum.comment.id', $parent)->has('forum.posts', 4));
        $this->get("$url?view=forum&sort=discussed")->assertInertia(fn (Assert $page) => $page
            ->where('forum.posts.0.id', $first)->where('forum.comments', 5)->where('forum.discussions', 2));
        $this->birch->students()->attach($other = $this->member('student'));
        $this->actingAs($other)->get("$url?view=forum&thread=$first&comment=$parent")->assertNotFound();
        $this->post("$url/forum/$first/replies", ['reply_to_id' => $parent, 'message' => 'Other class'])->assertNotFound();
        $this->actingAs($this->admin)->delete("$url/forum/$parent")->assertRedirect();
        $this->get("$url?view=forum&thread=$first")->assertInertia(fn (Assert $page) => $page->has('forum.posts', 4));
    }

    public function test_votes_are_private_unique_and_scoped_to_current_subject_members(): void
    {
        $course = $this->school->subjects()->create(['grade' => 3, 'name' => 'Math', 'code' => 'M3']);
        $reading = $this->school->subjects()->create(['grade' => 3, 'name' => 'Reading', 'code' => 'R3']);
        $url = '/subjects/'.$course->id;
        $topic = ['title' => 'Fractions', 'section_id' => $this->maple->id, 'message' => 'Question'];
        $this->actingAs($this->teacher)->post("$url/forum", $topic);
        $id = DB::table('forum_posts')->sole()->id;
        $vote = "$url/forum/$id/vote";
        $this->post("$url/forum", $topic);
        $this->post("$url/forum/$id/replies", ['message' => 'Hint']);
        $comment = DB::table('forum_posts')->max('id');
        $this->actingAs($this->student)->put($vote, ['value' => 2])->assertSessionHasErrors('value');
        $this->put("/subjects/$reading->id/forum/$id/vote", ['value' => 1])->assertNotFound();
        $this->put($vote, ['value' => 1])->assertSessionHasNoErrors();
        $this->put($vote, ['value' => 1])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('forum_votes', 1);
        $this->get("$url?view=forum&sort=top")->assertInertia(fn (Assert $page) => $page
            ->where('forum.posts.0.id', $id)->where('forum.posts.0.score', 1)->where('forum.posts.0.vote', 1)
            ->missing('forum.posts.0.voters'));
        $this->put("$url/forum/$comment/vote", ['value' => 1])->assertSessionHasNoErrors();
        $this->actingAs($this->teacher)->get("$url?view=forum&thread=$id")->assertInertia(fn (Assert $page) => $page
            ->where('forum.thread.vote', 0)->where('forum.thread.score', 1)->where('forum.posts.0.score', 1));
        $this->actingAs($this->student)->put($vote, ['value' => -1])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('forum_votes', ['post_id' => $id, 'value' => -1]);
        $this->put($vote, ['value' => 0])->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('forum_votes', ['post_id' => $id]);
        foreach ([$this->admin, $this->parent] as $viewer) {
            $this->actingAs($viewer)->put($vote, ['value' => 1])->assertForbidden();
        }
        $this->birch->students()->attach($other = $this->member('student'));
        $this->actingAs($other)->put($vote, ['value' => 1])->assertNotFound();
        $this->maple->teachers()->detach();
        $this->actingAs($this->teacher)->put($vote, ['value' => 1])->assertNotFound();
        $this->actingAs($this->admin)->delete("$url/forum/$id")->assertRedirect();
        $this->assertDatabaseCount('forum_votes', 0);
    }

    public function test_ending_the_year_closes_forum_and_subject_access_for_the_old_roster(): void
    {
        $subject = $this->school->subjects()->create(['name' => 'Reading', 'grade' => 3, 'code' => 'R3']);
        $url = '/subjects/'.$subject->id;
        $topic = ['title' => 'Chapter one', 'message' => 'What do you think happens next?', 'section_id' => $this->maple->id];
        $this->actingAs($this->teacher)->post("$url/forum", $topic)->assertSessionHasNoErrors();
        $thread = DB::table('forum_posts')->sole()->id;
        $this->actingAs($this->student)->get($url.'?view=forum')->assertInertia(fn (Assert $page) => $page
            ->where('forum.posts.0.role', 'teacher')->where('forum.posts.0.title', 'Chapter one'));
        $this->maple->academicYear->update(['is_current' => false]);
        foreach ([$this->teacher, $this->student] as $viewer) {
            $this->actingAs($viewer)->get('/subjects')->assertInertia(fn (Assert $page) => $page->has('subjects', 0));
            $this->get($url)->assertNotFound();
            $this->get("$url?view=forum&thread=$thread")->assertNotFound();
            $this->post("$url/forum", $topic)->assertNotFound();
            $this->post("$url/forum/$thread/replies", ['message' => 'My prediction'])->assertNotFound();
        }
        $this->actingAs($this->admin)->get("$url?view=forum")->assertInertia(fn (Assert $page) => $page->has('forum.posts', 0));
        $this->assertDatabaseCount('forum_posts', 1);
    }

    public function test_admin_broadcast_and_teacher_section_selection_are_school_scoped(): void
    {
        $otherSchool = School::create(['name' => 'West']);
        $outsider = User::factory()->create(['school_id' => $otherSchool->id, 'role' => 'admin']);
        $foreignYear = $otherSchool->academicYears()->create([
            'name' => '2026', 'starts_on' => '2026-01-01', 'ends_on' => '2026-12-31', 'is_current' => true,
        ]);
        $foreign = $otherSchool->sections()->create(['academic_year_id' => $foreignYear->id, 'name' => 'Elm', 'grade' => 4]);
        $this->actingAs($this->admin)->post('/announcements', ['destination' => 'school'] + self::NOTICE)->assertSessionHasNoErrors();
        $this->post('/announcements', ['destination' => 'sections', 'section_ids' => [$foreign->id]] + self::NOTICE)
            ->assertSessionHasErrors('section_ids');
        $this->actingAs($outsider)->get('/announcements')->assertInertia(fn (Assert $page) => $page->has('board.posts', 0));
        $this->actingAs($this->teacher)->get('/announcements')->assertInertia(fn (Assert $page) => $page
            ->has('board.sections', 2)->where('board.posts.0.schoolWide', true));
        $this->get('/announcements?section='.$this->other->id)->assertNotFound();
        $this->post('/announcements', ['destination' => 'school'] + self::NOTICE)->assertSessionHasErrors('destination');
        $this->post('/announcements', ['destination' => 'sections', 'section_ids' => [$this->maple->id, $this->other->id],
            'files' => [$this->file()]] + self::NOTICE)->assertSessionHasErrors('section_ids');
        Storage::disk('local')->assertDirectoryEmpty('/');
        $this->post('/announcements', ['destination' => 'sections', 'section_ids' => [$this->birch->id]] + self::NOTICE)
            ->assertSessionHasNoErrors();
        $this->post('/announcements', self::NOTICE)->assertSessionHasNoErrors();
        $this->assertDatabaseCount('class_post_section', 3);
        $this->actingAs($this->student)->get('/announcements')->assertInertia(fn (Assert $page) => $page
            ->has('board.posts', 2)->where('board.posts.0.sectionIds', [$this->maple->id]));
        $this->actingAs($this->member('student'))->get('/announcements')->assertInertia(fn (Assert $page) => $page->has('board.posts', 1));
        $this->actingAs($this->member('teacher'))->post('/announcements', self::NOTICE)->assertSessionHasErrors('section_ids');
    }

    public function test_recipient_choice_controls_both_feed_and_private_files(): void
    {
        $ids = [];
        foreach (['students', 'parents', 'both'] as $audience) {
            $this->actingAs($this->teacher)->post('/announcements', [
                'audience' => $audience, 'files' => [$this->file()],
            ] + self::NOTICE)->assertSessionHasNoErrors();
            $ids[$audience] = DB::table('class_posts')->max('id');
        }
        foreach (['students' => $this->student, 'parents' => $this->parent] as $audience => $viewer) {
            $this->actingAs($viewer)->get('/announcements')->assertInertia(fn (Assert $page) => $page
                ->has('board.posts', 2)->where('board.posts.1.audience', $audience)
                ->missing('board.posts.0.files.0.path')->missing('board.sections.0.students'));
            $this->post('/announcements', self::NOTICE)->assertForbidden();
            $this->delete('/class-posts/'.$ids['both'])->assertForbidden();
            foreach ($ids as $role => $id) {
                $response = $this->get("/class-posts/$id/files/0");
                if ($role === 'both' || $role === $audience) {
                    $response->assertDownload('notes.pdf');
                } else {
                    $response->assertNotFound();
                }
            }
        }
        $file = '/class-posts/'.$ids['both'].'/files/0';
        $this->student->update(['active' => false]);
        $this->actingAs($this->parent)->get($file)->assertNotFound();
        $this->student->update(['active' => true]);
        $this->parent->children()->detach();
        $this->get($file)->assertNotFound();
        $this->maple->students()->detach();
        $this->actingAs($this->student)->get($file)->assertNotFound();
        $this->actingAs($this->teacher)->delete('/class-posts/'.$ids['both'])->assertRedirect();
        $this->assertCount(2, Storage::disk('local')->allFiles());
    }

    public function test_a_parent_sees_each_post_once_only_for_current_active_linked_children(): void
    {
        $sibling = $this->member('student');
        $this->parent->children()->attach($sibling);
        $this->birch->students()->attach($sibling);
        $this->actingAs($this->teacher)->post('/announcements', ['audience' => 'parents'] + self::NOTICE)
            ->assertSessionHasNoErrors();
        $this->other->teachers()->attach($this->teacher);
        $this->other->students()->attach($third = $this->member('student'));
        $this->actingAs($this->parent)->get('/announcements')->assertInertia(fn (Assert $page) => $page
            ->has('board.posts', 1)->has('board.posts.0.sectionIds', 2));
        $this->get('/announcements?section='.$this->other->id)->assertNotFound();
        $this->actingAs($third)->get('/announcements')->assertInertia(fn (Assert $page) => $page->has('board.posts', 0));
        $this->student->update(['active' => false]);
        $this->actingAs($this->parent)->get('/announcements')->assertInertia(fn (Assert $page) => $page
            ->where('board.posts.0.sectionIds', [$this->birch->id]));
        $this->parent->children()->detach($sibling);
        $this->get('/announcements')->assertInertia(fn (Assert $page) => $page->has('board.posts', 0));
    }

    public function test_files_and_submissions_cannot_cross_schools_or_post_types(): void
    {
        $this->actingAs($this->teacher)->post('/announcements', ['files' => [$this->file()]] + self::NOTICE)
            ->assertSessionHasNoErrors();
        $id = DB::table('class_posts')->value('id');
        $this->actingAs($this->student)->post("/quizzes/$id/submit", ['answers' => [0]])->assertNotFound();
        $this->get("/class-posts/$id/files/2")->assertNotFound();
        $outsider = User::factory()->create(['school_id' => School::create(['name' => 'West'])->id, 'role' => 'admin']);
        $this->actingAs($outsider)->get("/class-posts/$id/files/0")->assertNotFound();
        $this->delete("/class-posts/$id")->assertNotFound();
        $this->actingAs($this->admin)->get("/class-posts/$id/files/0")->assertDownload('notes.pdf');
        $this->assertDatabaseCount('quiz_submissions', 0);
    }

    public function test_materials_are_separate_and_follow_current_sections(): void
    {
        $data = ['title' => 'Fractions', 'destination' => 'sections', 'section_ids' => [$this->maple->id]];
        $this->actingAs($this->teacher)->post('/materials', $data)->assertSessionHasErrors('files');
        $this->post('/materials', $data + ['files' => [UploadedFile::fake()->create('hidden.exe', 3, 'application/pdf')]])
            ->assertSessionHasErrors('files.0');
        $this->post('/materials', $data + ['files' => [UploadedFile::fake()->create('big.pdf', 2049, 'application/pdf')]])
            ->assertSessionHasErrors('files.0');
        $slides = UploadedFile::fake()->create('slides.pptx', 120, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
        $this->post('/materials', $data + ['files' => [$this->file(), $slides]])->assertSessionHasNoErrors();
        $id = DB::table('class_posts')->value('id');
        $url = "/class-posts/$id/files/1";
        $this->actingAs($this->student)->get('/materials')->assertInertia(fn (Assert $page) => $page
            ->has('board.posts', 1)->has('board.posts.0.files', 2)->where('board.posts.0.title', 'Fractions'));
        $this->get('/announcements')->assertInertia(fn (Assert $page) => $page->has('board.posts', 0));
        $this->get($url)->assertDownload('slides.pptx');
        $this->actingAs($this->parent)->get('/materials')->assertForbidden();
        $this->get($url)->assertNotFound();
        $peer = $this->member('teacher');
        $this->maple->teachers()->attach($peer);
        $this->actingAs($peer)->delete("/class-posts/$id")->assertForbidden();
        $this->maple->teachers()->detach($this->teacher);
        $this->actingAs($this->teacher)->get($url)->assertNotFound();
        $this->delete("/class-posts/$id")->assertNotFound();
        $this->maple->academicYear->update(['is_current' => false]);
        $this->actingAs($this->student)->get($url)->assertNotFound();
        $this->actingAs($peer)->post('/materials', $data + ['files' => [$this->file()]])->assertSessionHasErrors('section_ids');
    }

    public function test_standalone_quizzes_are_graded_once_without_leaking_answers_or_scores(): void
    {
        $this->actingAs($this->teacher)->post('/quizzes', self::QUIZ)->assertSessionHasNoErrors();
        $id = DB::table('class_posts')->value('id');
        $url = "/quizzes/$id/submit";
        $this->get('/announcements')->assertInertia(fn (Assert $page) => $page->has('board.posts', 0));
        $this->post($url)->assertForbidden();
        $this->actingAs($this->parent)->get('/quizzes')->assertForbidden();
        $this->actingAs($this->member('student'))->post($url)->assertNotFound();
        $this->actingAs($this->student)->get('/quizzes')->assertInertia(fn (Assert $page) => $page
            ->has('board.posts.0.quiz.questions', 2)->missing('board.posts.0.quiz.questions.0.answer')
            ->where('board.posts.0.quiz.results', null)->where('board.posts.0.quiz.score', null));
        $this->post($url, ['answers' => [3, 1]])->assertSessionHasErrors('answers');
        $this->post($url, ['answers' => [0, 1], 'score' => 2])->assertSessionHasNoErrors();
        $this->post($url, ['answers' => [0, 2]])->assertSessionHasErrors('answers');
        $this->get('/quizzes')->assertInertia(fn (Assert $page) => $page->where('board.posts.0.quiz.score', 1));
        $peer = $this->member('student');
        $this->birch->students()->attach($peer);
        $this->actingAs($peer)->get('/quizzes')->assertInertia(fn (Assert $page) => $page
            ->where('board.posts.0.quiz.score', null)->where('board.posts.0.quiz.results', null));
        $this->actingAs($this->teacher)->get('/quizzes')->assertInertia(fn (Assert $page) => $page
            ->where('board.posts.0.quiz.results.0.name', $this->student->name)->where('board.posts.0.quiz.results.0.score', 1));
        $this->get('/quizzes?section='.$this->birch->id)->assertInertia(fn (Assert $page) => $page->has('board.posts.0.quiz.results', 0));
        $this->maple->teachers()->detach();
        $this->get('/quizzes')->assertInertia(fn (Assert $page) => $page->has('board.posts.0.quiz.results', 0));
        $this->delete("/class-posts/$id")->assertForbidden();
        $this->actingAs($this->admin)->delete("/class-posts/$id")->assertRedirect();
        $this->assertDatabaseCount('quiz_submissions', 0);
    }

    public function test_only_valid_teacher_quizzes_and_materials_can_be_published(): void
    {
        foreach ([$this->admin, $this->student, $this->parent] as $viewer) {
            $this->actingAs($viewer)->post('/quizzes', self::QUIZ)->assertForbidden();
            $this->post('/materials')->assertForbidden();
        }
        $this->actingAs($this->teacher);
        $this->post('/announcements', self::NOTICE + self::QUIZ)->assertSessionHasErrors('questions');
        $this->post('/quizzes', ['files' => [$this->file()]] + self::QUIZ)->assertSessionHasErrors('files');
        $bad = self::QUIZ;
        $bad['questions'][0]['answer'] = 3;
        $this->post('/quizzes', $bad)->assertSessionHasErrors('questions.0');
        $this->post('/quizzes', ['destination' => 'sections', 'section_ids' => [$this->other->id]] + self::QUIZ)
            ->assertSessionHasErrors('section_ids');
        $this->assertDatabaseCount('class_posts', 0);
    }
}
