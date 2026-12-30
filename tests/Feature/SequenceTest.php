<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SequenceTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private Subject $subject;

    protected function setUp(): void
    {
        parent::setUp();

        $this->school = School::create(['name' => 'Oak School']);
        $this->actingAs(User::factory()->create(['school_id' => $this->school->id, 'role' => 'admin']));
        $this->subject = $this->school->subjects()->create(['grade' => 3, 'name' => 'Science', 'code' => 'SCI']);
    }

    public function test_goal_order_survives_edits_and_rebalances_when_goals_move_or_are_removed(): void
    {
        foreach (['Compare seeds.', 'Identify leaves.', 'Describe roots.'] as $description) {
            $this->post('/competencies', ['subject_id' => $this->subject->id, 'description' => $description])
                ->assertSessionHasNoErrors();
        }
        [$first, $second, $third] = $this->subject->competencies()->get();
        $this->assertSame([1, 2, 3], [$first->position, $second->position, $third->position]);

        $order = [$third->id, $first->id, $second->id];
        $this->patch("/subjects/{$this->subject->id}/sequence", ['competency_ids' => $order])
            ->assertSessionHasNoErrors()->assertRedirect();
        $this->put("/competencies/{$first->id}", [
            'subject_id' => $this->subject->id, 'description' => 'Compare seed sizes.', 'position' => 50,
        ])->assertSessionHasNoErrors();
        $this->assertSame($order, $this->subject->competencies()->pluck('id')->all());
        $this->assertSame(2, $first->fresh()->position);

        $other = $this->school->subjects()->create(['grade' => 3, 'name' => 'Mathematics', 'code' => 'MATH']);
        $other->competencies()->create(['description' => 'Count to 100.']);
        $this->put("/competencies/{$first->id}", [
            'subject_id' => $other->id, 'description' => 'Measure seed sizes.',
        ])->assertSessionHasNoErrors();
        $this->assertSame(2, $first->fresh()->position);
        $this->assertSame(2, $second->fresh()->position);
        $this->delete("/competencies/{$third->id}")->assertSessionHasNoErrors();
        $this->assertSame(1, $second->fresh()->position);
    }

    public function test_a_stale_or_invalid_order_cannot_partially_update_the_map(): void
    {
        $first = $this->subject->competencies()->create(['description' => 'A', 'position' => 1]);
        $second = $this->subject->competencies()->create(['description' => 'B', 'position' => 2]);
        $other = $this->school->subjects()->create(['grade' => 4, 'name' => 'Science', 'code' => 'SCI']);
        $outside = $other->competencies()->create(['description' => 'C']);

        foreach ([[$second->id], [$second->id, $second->id], [$second->id, $outside->id], [2 => $second->id, 1 => $first->id]] as $ids) {
            $this->patch("/subjects/{$this->subject->id}/sequence", ['competency_ids' => $ids])
                ->assertSessionHasErrors('competency_ids');
        }
        $this->assertSame([1, 2], [$first->fresh()->position, $second->fresh()->position]);
    }

    public function test_only_the_subjects_school_administrator_can_change_the_sequence(): void
    {
        $other = School::create(['name' => 'Elm School']);
        $outside = $other->subjects()->create(['grade' => 3, 'name' => 'English', 'code' => 'ENG']);
        $this->patch("/subjects/{$outside->id}/sequence", ['competency_ids' => []])->assertNotFound();

        foreach (['teacher', 'parent', 'student'] as $role) {
            $this->actingAs(User::factory()->create(['school_id' => $this->school->id, 'role' => $role]));
            $this->patch("/subjects/{$this->subject->id}/sequence", ['competency_ids' => []])->assertForbidden();
        }
    }
}
