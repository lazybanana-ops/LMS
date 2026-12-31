<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ClassGamesTest extends TestCase
{
    use RefreshDatabase;

    private Section $section;

    private User $student;

    private User $teacher;

    protected function setUp(): void
    {
        parent::setUp();
        $school = School::create(['name' => 'North Elementary']);
        $year = $school->academicYears()->create([
            'name' => '2026', 'starts_on' => '2026-01-01', 'ends_on' => '2026-12-31', 'is_current' => true,
        ]);
        $this->section = $school->sections()->create([
            'grade' => 3, 'name' => 'Cedar', 'academic_year_id' => $year->id,
        ]);
        $this->teacher = $this->member('teacher');
        $this->student = $this->member('student');
        $this->section->teachers()->attach($this->teacher);
        $this->section->students()->attach($this->student);
    }

    private function member(string $role): User
    {
        return User::factory()->create(['school_id' => $this->section->school_id, 'role' => $role]);
    }

    private function challenge(int $target = 5): TestResponse
    {
        return $this->post('/games/challenges', [
            'section_id' => $this->section->id, 'title' => 'Reach the moon', 'target' => $target,
        ]);
    }

    private function start(string $game = 'math'): TestResponse
    {
        return $this->postJson('/games/rounds', ['section_id' => $this->section->id, 'game' => $game]);
    }

    private function answer(int $round, int $index, bool $correct = true): TestResponse
    {
        $questions = DB::table('game_rounds')->where('id', $round)->value('questions');
        $question = json_decode($questions, true, flags: JSON_THROW_ON_ERROR)[$index];
        $answer = $question['answer'];
        if (! $correct) {
            $answer = array_values(array_diff($question['choices'], [$answer]))[0];
        }

        return $this->postJson("/games/rounds/{$round}/answers", ['index' => $index, 'answer' => $answer]);
    }

    public function test_classmates_pool_correct_answers_across_games_without_sharing_personal_scores(): void
    {
        $peer = $this->member('student');
        $this->section->students()->attach($peer);
        $this->actingAs($this->teacher);
        $this->challenge()->assertRedirect()->assertSessionHasNoErrors();
        $this->actingAs($this->student);
        $math = $this->start()->assertOk()->assertJsonPath('index', 0)->assertJsonMissingPath('question.answer')
            ->assertJsonMissingPath('questions')->assertJsonCount(4, 'question.choices')->json('id');
        $this->answer($math, 0, false)->assertOk()->assertJsonPath('feedback.correct', false)
            ->assertJsonPath('feedback.earned', false)->assertJsonPath('score', 0);
        $this->answer($math, 1)->assertOk()->assertJsonPath('feedback.earned', true);
        $this->answer($math, 1)->assertConflict();
        $this->start()->assertOk()->assertJsonPath('id', $math)->assertJsonPath('index', 2)
            ->assertJsonPath('score', 1)->assertJsonPath('feedback', null);

        $this->actingAs($peer);
        $this->answer($math, 2)->assertNotFound();
        $words = $this->start('words')->assertOk()->assertJsonMissingPath('question.answer')->json('id');
        for ($index = 0; $index < 5; $index++) {
            $result = $this->answer($words, $index)->assertOk()
                ->assertJsonPath('feedback.correct', true)->assertJsonPath('feedback.earned', $index < 4);
        }
        $result->assertJsonPath('question', null)->assertJsonPath('score', 5);
        $this->postJson("/games/rounds/{$words}/answers", ['index' => 4, 'answer' => 'CAT'])->assertConflict();
        $this->get('/games')->assertInertia(fn (Assert $page) => $page
            ->where('games.best.words', 5)->where('games.challenge.mine', 4));
        $this->actingAs($this->student)->get('/games')->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')->where('screen', 'games')->where('games.length', 5)
            ->missing('games.section.students')->missing('games.sections.0.students')->missing('games.best.words')
            ->where('games.challenge.mine', 1)->where('games.challenge.contributors', 2)
            ->where('games.challenge.stars', 5)->where('games.challenge.status', 'completed'));
        $this->assertDatabaseCount('competency_progress', 0);
        $this->actingAs($this->teacher);
        $this->challenge(10)->assertRedirect()->assertSessionHasNoErrors();
    }

    public function test_practice_and_ended_rounds_do_not_contribute_to_a_new_goal(): void
    {
        $this->actingAs($this->student);
        $this->start('unknown')->assertJsonValidationErrors('game');
        $practice = $this->start()->assertOk()->json('id');
        $this->actingAs($this->teacher);
        $this->challenge(4)->assertSessionHasErrors('target');
        $this->challenge()->assertSessionHasNoErrors();
        $this->challenge()->assertSessionHasErrors('section_id');
        $id = $this->get('/games')->inertiaProps('games.challenge.id');
        $this->actingAs($this->student);
        $this->answer($practice, 0)->assertOk()->assertJsonPath('feedback.earned', false);
        $round = $this->start('words')->assertOk()->json('id');
        $this->answer($round, 0)->assertOk()->assertJsonPath('feedback.earned', true);
        $this->actingAs($this->teacher)->patch("/games/challenges/{$id}/end")->assertSessionHasNoErrors()->assertRedirect();
        $this->get('/games')->assertInertia(fn (Assert $page) => $page
            ->where('games.challenge.status', 'ended')->where('games.challenge.stars', 1));
        $this->challenge(20)->assertSessionHasNoErrors();
        $this->actingAs($this->student);
        $this->answer($round, 1)->assertOk()->assertJsonPath('feedback.earned', false);
        $this->get('/games')->assertInertia(fn (Assert $page) => $page
            ->where('games.challenge.target', 20)->where('games.challenge.stars', 0)
            ->where('games.challenge.status', 'active'));
    }

    public function test_only_assigned_teachers_manage_challenges_and_only_enrolled_students_play(): void
    {
        $this->actingAs($this->teacher);
        $this->challenge()->assertSessionHasNoErrors();
        $id = $this->get('/games')->inertiaProps('games.challenge.id');
        $this->start()->assertForbidden();
        foreach ([$this->member('parent'), $this->member('admin')] as $viewer) {
            $this->actingAs($viewer)->get('/games')->assertForbidden();
            $this->start()->assertForbidden();
            $this->challenge()->assertForbidden();
        }
        $this->actingAs($this->student);
        $this->challenge()->assertForbidden();
        $this->patch("/games/challenges/{$id}/end")->assertForbidden();
        $round = $this->start()->assertOk()->json('id');
        $this->section->students()->detach();
        $this->answer($round, 0)->assertNotFound();
        $this->start()->assertNotFound();
        $this->get('/games')->assertInertia(fn (Assert $page) => $page
            ->has('games.sections', 0)->where('games.section', null)->where('games.challenge', null));
        $this->actingAs($this->member('teacher'));
        $this->get('/games?section='.$this->section->id)->assertNotFound();
        $this->challenge()->assertNotFound();
        $this->patch("/games/challenges/{$id}/end")->assertNotFound();
    }

    public function test_membership_must_match_the_viewers_school_and_current_year(): void
    {
        $other = School::create(['name' => 'South Elementary']);
        $this->teacher->update(['school_id' => $other->id]);
        $this->actingAs($this->teacher)->get('/games?section='.$this->section->id)->assertNotFound();
        $this->challenge()->assertNotFound();
        $this->actingAs($this->student);
        $round = $this->start()->assertOk()->json('id');
        $this->student->update(['school_id' => $other->id]);
        $this->get('/games?section='.$this->section->id)->assertNotFound();
        $this->answer($round, 0)->assertNotFound();
        $this->student->update(['school_id' => $this->section->school_id]);
        $this->section->academicYear->update(['is_current' => false]);
        $this->get('/games')->assertInertia(fn (Assert $page) => $page
            ->where('games.year', null)->where('games.section', null));
        $this->start()->assertNotFound();
        $this->answer($round, 0)->assertNotFound();
    }
}
