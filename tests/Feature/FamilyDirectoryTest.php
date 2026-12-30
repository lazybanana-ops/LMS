<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class FamilyDirectoryTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private User $parent;

    private string $url;

    protected function setUp(): void
    {
        parent::setUp();

        $this->school = School::create(['name' => 'Bridge Primary']);
        $this->parent = $this->account('parent');
        $this->url = "/people/{$this->parent->id}/children";
        $this->actingAs($this->account('admin'));
    }

    public function test_admin_can_distinguish_linked_children_and_eligible_students(): void
    {
        $child = $this->account('student');
        $disabledChild = $this->account('student', ['active' => false]);
        $otherSchool = School::create(['name' => 'Another School']);
        $foreign = $this->account('student', ['school_id' => $otherSchool->id]);
        $this->parent->children()->attach([$child->id, $disabledChild->id, $foreign->id]);

        $this->account('student', ['active' => false]);
        $this->account('teacher');
        $this->account('student', ['school_id' => $otherSchool->id]);
        $candidate = $this->account('student');
        $this->account('parent')->children()->attach($candidate);

        $this->get($this->url)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')->where('screen', 'families')
            ->where('family.parent.email', $this->parent->email)
            ->missing('family.parent.created_at')
            ->where('family.children.total', 2)
            ->where('family.candidates.total', 1)
            ->where('family.candidates.data.0.id', $candidate->id)
            ->missing('family.candidates.data.0.created_at')
        );

        $this->parent->update(['active' => false]);
        $this->get($this->url)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('family.candidates', null)
            ->where('family.children.total', 2)
        );
    }

    public function test_candidate_search_matches_name_or_email_and_retains_the_filter_across_pages(): void
    {
        User::factory()->count(10)->create([
            'school_id' => $this->school->id, 'role' => 'student', 'name' => 'Chris',
        ]);
        $student = $this->account('student', ['name' => 'Taylor', 'email' => 'chris.taylor@example.org']);
        $this->account('student', ['name' => 'Alex', 'email' => 'alex@example.org']);

        $this->get($this->url.'?search=CHRIS&page=2')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('family.candidates.total', 11)
            ->has('family.candidates.data', 1)
            ->where('family.candidates.data.0.id', $student->id)
            ->where('family.candidates.prev_page_url', fn ($url) => str_contains($url, 'search=CHRIS'))
        );
        $this->get($this->url.'?search[]=x')->assertSessionHasErrors('search');
    }

    public function test_directory_is_only_for_admins_and_parents_in_their_school(): void
    {
        $other = $this->account('parent', ['school_id' => School::create(['name' => 'Elsewhere'])->id]);
        $student = $this->account('student');
        $this->get("/people/{$other->id}/children")->assertNotFound();
        $this->get("/people/{$student->id}/children")->assertNotFound();

        foreach ([$this->parent, $student, $this->account('teacher')] as $actor) {
            $this->actingAs($actor)->get($this->url)->assertForbidden();
        }
    }

    private function account(string $role, array $attributes = []): User
    {
        return User::factory()->create(['school_id' => $this->school->id, 'role' => $role, ...$attributes]);
    }
}
