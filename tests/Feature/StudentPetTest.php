<?php

namespace Tests\Feature;

use App\Learning\MiniGames;
use App\Models\School;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StudentPetTest extends TestCase
{
    use RefreshDatabase;

    private const PROFILE = ['species' => 'bunny', 'name' => 'Pip', 'color' => 'mint', 'accessory' => null];

    private School $school;

    private Section $section;

    private User $student;

    private User $teacher;

    private int $goal;

    protected function setUp(): void
    {
        parent::setUp();
        $this->school = School::create(['name' => 'North Elementary']);
        $year = $this->school->academicYears()->create([
            'name' => '2026', 'starts_on' => '2026-01-01', 'ends_on' => '2026-12-31', 'is_current' => true,
        ]);
        $this->section = $this->school->sections()->create([
            'grade' => 1, 'name' => 'Birch', 'academic_year_id' => $year->id,
        ]);
        $this->student = User::factory()->create(['school_id' => $this->school->id]);
        $this->section->students()->attach($this->student);
        $this->teacher = User::factory()->create(['school_id' => $this->school->id, 'role' => 'teacher']);
        $this->section->teachers()->attach($this->teacher);
        $this->goal = $this->school->subjects()->create(['grade' => 1, 'name' => 'Math', 'code' => 'MATH'])
            ->competencies()->create(['description' => 'Add up to ten.'])->id;
    }

    public function test_only_active_students_with_a_school_can_view_or_save_a_pet(): void
    {
        $this->get('/my-pet')->assertRedirect(route('login'));
        $this->put('/my-pet', self::PROFILE)->assertRedirect(route('login'));
        foreach (['teacher', 'admin', 'parent'] as $role) {
            $user = User::factory()->create(['school_id' => $this->school->id, 'role' => $role]);
            if ($role === 'parent') {
                $user->children()->attach($this->student);
            }
            $this->actingAs($user)->get('/my-pet')->assertForbidden();
            $this->put('/my-pet', ['student_id' => $this->student->id] + self::PROFILE)->assertForbidden();
        }
        $this->actingAs(User::factory()->create())->get('/my-pet')->assertForbidden();
        $this->put('/my-pet', self::PROFILE)->assertForbidden();
        $this->student->update(['active' => false]);
        $this->actingAs($this->student)->get('/my-pet')->assertRedirect(route('login'));
        $this->actingAs($this->student)->put('/my-pet', self::PROFILE)->assertRedirect(route('login'));
        $this->assertDatabaseCount('student_pets', 0);
    }

    public function test_a_new_student_can_adopt_and_change_one_pet_without_a_class(): void
    {
        $this->section->students()->detach();
        $this->actingAs($this->student)->get('/my-pet')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')->where('screen', 'my-pet')->where('pet.profile', null)
            ->where('pet.canPlay', false)->where('pet.points', 0)->has('pet.cheers.0')
            ->where('pet.accessories', ['scarf' => 1, 'glasses' => 3, 'flower' => 5, 'crown' => 8])
            ->where('pet.abilities', ['hop' => 0, 'spin' => 2, 'rainbow' => 6]));
        $this->put('/my-pet', self::PROFILE)->assertSessionHasNoErrors()->assertRedirect('/my-pet');
        $this->get('/my-pet')->assertInertia(fn (Assert $page) => $page->where('pet.profile', self::PROFILE));
        $changed = ['species' => 'dog', 'color' => 'lilac', 'name' => 'Mochi'] + self::PROFILE;
        $this->put('/my-pet', $changed)->assertSessionHasNoErrors();
        $this->get('/my-pet')->assertInertia(fn (Assert $page) => $page->where('pet.profile', $changed));
        $this->assertDatabaseCount('student_pets', 1);
    }

    public function test_invalid_choices_and_unearned_accessories_cannot_replace_a_pet(): void
    {
        $this->actingAs($this->student)->put('/my-pet', self::PROFILE)->assertSessionHasNoErrors();
        $this->put('/my-pet', [])->assertSessionHasErrors(array_keys(self::PROFILE));
        $this->put('/my-pet', ['species' => 'wolf', 'name' => 'Any text', 'color' => 'gray', 'accessory' => 'cape'])
            ->assertSessionHasErrors(array_keys(self::PROFILE));
        $this->put('/my-pet', ['name' => 'Sunny', 'accessory' => 'crown', 'points' => 100] + self::PROFILE)
            ->assertSessionHasErrors('accessory');
        $this->get('/my-pet')->assertInertia(fn (Assert $page) => $page
            ->where('pet.profile', self::PROFILE)->where('pet.points', 0));
    }

    public function test_finishing_a_practice_round_earns_one_point_even_with_no_correct_answers(): void
    {
        $round = $this->actingAs($this->student)->postJson('/games/rounds', [
            'section_id' => $this->section->id, 'game' => 'math',
        ])->assertOk()->json('id');
        $url = "/games/rounds/{$round}/answers";
        for ($index = 0; $index < MiniGames::LENGTH - 1; $index++) {
            $this->postJson($url, ['index' => $index, 'answer' => '0'])->assertOk();
        }
        $this->get('/my-pet')->assertInertia(fn (Assert $page) => $page
            ->where('pet.canPlay', true)->where('pet.rounds', 0)->where('pet.points', 0));
        $last = ['index' => $index, 'answer' => '0'];
        $this->postJson($url, $last)->assertOk()->assertJsonPath('score', 0);
        $this->postJson($url, $last)->assertConflict();
        $profile = ['accessory' => 'scarf'] + self::PROFILE;
        $this->put('/my-pet', $profile)->assertSessionHasNoErrors();
        $this->get('/my-pet')->assertInertia(fn (Assert $page) => $page
            ->where('pet.points', 1)->where('pet.rounds', 1)->where('pet.profile', $profile)->has('pet.cheers.0'));
    }

    public function test_correcting_and_resaving_mastery_neither_removes_rewards_nor_grants_duplicates(): void
    {
        $key = ['section_id' => $this->section->id, 'student_id' => $this->student->id, 'competency_id' => $this->goal];
        $this->actingAs($this->student)->put('/my-pet', self::PROFILE)->assertSessionHasNoErrors();
        foreach (['practicing', 'mastered', 'mastered', 'not_started', 'mastered'] as $status) {
            $this->actingAs($this->teacher)->patch('/learning-maps/progress', ['status' => $status] + $key)
                ->assertRedirect()->assertSessionHasNoErrors();
            $this->actingAs($this->student)->get('/my-pet')->assertInertia(fn (Assert $page) => $page
                ->where('pet.points', $status === 'practicing' ? 0 : 1));
            if ($status === 'not_started') {
                $this->put('/my-pet', ['accessory' => 'scarf'] + self::PROFILE)->assertSessionHasNoErrors();
            }
        }
        $this->get('/my-pet')->assertInertia(fn (Assert $page) => $page
            ->where('pet.mastered', 1)->where('pet.profile.accessory', 'scarf'));
    }

    public function test_existing_learning_and_profiles_stay_with_the_student_and_school_across_years(): void
    {
        $migration = require database_path('migrations/2026_12_31_000002_create_student_pet_tables.php');
        $migration->down();
        $this->section->academicYear->update(['is_current' => false]);
        $learner = ['student_id' => $this->student->id, 'academic_year_id' => $this->section->academic_year_id];
        DB::table('competency_progress')->insert($learner + [
            'teacher_id' => $this->teacher->id, 'competency_id' => $this->goal, 'status' => 'mastered',
        ]);
        $round = $learner + [
            'section_id' => $this->section->id, 'game' => 'words', 'answered' => MiniGames::LENGTH, 'score' => 4,
        ];
        DB::table('game_rounds')->insert([$round, $round]);
        $migration->up();
        $profile = ['accessory' => 'glasses'] + self::PROFILE;
        $this->actingAs($this->student)->put('/my-pet', $profile)->assertSessionHasNoErrors();
        $peer = User::factory()->create(['school_id' => $this->school->id]);
        $this->section->students()->attach($peer);
        $this->actingAs($peer)->get('/my-pet?student='.$this->student->id)->assertInertia(fn (Assert $page) => $page
            ->where('pet.points', 0)->where('pet.profile', null));
        $this->put('/my-pet', ['student_id' => $this->student->id] + self::PROFILE)->assertSessionHasNoErrors();

        $this->student->update(['school_id' => School::create(['name' => 'South Elementary'])->id]);
        $this->actingAs($this->student)->get('/my-pet')->assertInertia(fn (Assert $page) => $page
            ->where('pet.profile', null)->where('pet.rounds', 0)->where('pet.points', 0));
        $this->put('/my-pet', ['school_id' => $this->school->id] + $profile)->assertSessionHasErrors('accessory');
        $this->put('/my-pet', ['school_id' => $this->school->id] + self::PROFILE)->assertSessionHasNoErrors();

        $this->student->update(['school_id' => $this->school->id]);
        $this->get('/my-pet')->assertInertia(fn (Assert $page) => $page
            ->where('pet.profile', $profile)->where('pet.points', 3)->where('pet.canPlay', false)
            ->where('pet.rounds', 2)->where('pet.mastered', 1));
    }
}
