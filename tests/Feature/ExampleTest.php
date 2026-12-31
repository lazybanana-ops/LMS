<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_entry_redirects_to_sign_in(): void
    {
        $this->get(route('home'))->assertRedirect(route('login'));
    }

    public function test_enrollment_controls_class_and_roster_visibility(): void
    {
        $this->artisan('school:create', ['school' => 'Sample', 'email' => 'admin@example.test', '--sample' => true])->assertSuccessful();
        $class = Section::firstOrFail();
        $teacher = $class->teachers()->firstOrFail();
        $child = $class->students()->firstOrFail();
        $other = Section::whereKeyNot($class->id)->firstOrFail();

        foreach ([$teacher, $child] as $user) {
            $this->flushSession()->actingAs($user)->get('/dashboard')->assertOk()->assertInertia(fn ($page) => $page->has('sections', 1)->missing('counts'));
            $this->get('/people')->assertForbidden();
            $this->get('/sections/'.$other->id)->assertNotFound();
            $this->get('/school')->assertForbidden();
            $this->get('/subjects')->assertOk()->assertInertia(fn ($page) => $page
                ->has('subjects', 3)->has('sections', 1)
                ->where('sections.0.id', $class->id)
                ->where('sections.0.teachers.0.id', $teacher->id)
                ->missing('sections.0.students'));
        }
        $this->get('/sections/'.$class->id)->assertOk()->assertInertia(fn ($page) => $page
            ->has('sectionSubjects', 3)->missing('section.students')->missing('candidates'));
        $this->flushSession()->actingAs($teacher)->get('/sections/'.$class->id)->assertOk()->assertInertia(fn ($page) => $page->has('section.students', 12)->missing('candidates'));
        $admin = User::factory()->create(['role' => 'admin', 'school_id' => School::create(['name' => 'Other'])->id]);
        $this->flushSession()->actingAs($admin)->get('/sections/'.$class->id)->assertNotFound();
        $this->get('/people')->assertOk()->assertInertia(fn ($page) => $page->has('people.data', 1));
    }
}
