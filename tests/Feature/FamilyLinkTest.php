<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class FamilyLinkTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private User $parent;

    private User $child;

    protected function setUp(): void
    {
        parent::setUp();

        $this->school = School::create(['name' => 'Valley Elementary']);
        $this->actingAs($this->member('admin'));
        $this->parent = $this->member('parent');
        $this->child = $this->member('student');
    }

    private function member(string $role, ?School $school = null): User
    {
        return User::factory()->create(['school_id' => ($school ?? $this->school)->id, 'role' => $role]);
    }

    public function test_parent_accounts_created_manually_or_by_csv_start_without_access_to_children(): void
    {
        $this->post('/people', [
            'name' => 'Robin', 'role' => 'parent', 'email' => 'robin@example.org',
            'password' => 'First-Password-42!', 'student_id' => $this->child->id,
        ])->assertSessionHasNoErrors()->assertSessionHas('success');

        $csv = "name,email,role,password\nSam,sam@example.org,parent,First-Password-43!\n";
        $this->post('/people/import', ['file' => UploadedFile::fake()->createWithContent('parents.csv', $csv)])
            ->assertSessionHasNoErrors()->assertSessionHas('success');

        $this->assertSame(3, $this->school->users()->where('role', 'parent')->whereNotNull('email_verified_at')->count());
        $this->assertDatabaseCount('parent_student', 0);
    }

    public function test_an_admin_can_link_siblings_and_multiple_parents_and_remove_one_link_at_a_time(): void
    {
        $sibling = $this->member('student');
        $otherParent = $this->member('parent');
        $url = "/people/{$this->parent->id}/children";

        foreach ([$this->child, $sibling] as $child) {
            $this->post($url, ['student_id' => $child->id])->assertSessionHasNoErrors()->assertSessionHas('success');
        }
        $this->post("/people/{$otherParent->id}/children", ['student_id' => $this->child->id])->assertSessionHasNoErrors();
        $this->post($url, ['student_id' => $this->child->id])->assertSessionHasErrors('student_id');
        $this->assertDatabaseCount('parent_student', 3);

        $this->delete("{$url}/{$this->child->id}")->assertSessionHasNoErrors()->assertSessionHas('success');
        $this->assertTrue($this->parent->children()->sole()->is($sibling));
        $this->assertTrue($this->child->parents()->sole()->is($otherParent));
        $this->delete("{$url}/{$this->child->id}")->assertNotFound();
    }

    public function test_only_admins_at_the_family_school_can_create_and_remove_links(): void
    {
        $this->parent->children()->attach($this->child);
        $url = "/people/{$this->parent->id}/children";
        $sibling = $this->member('student');

        foreach ([$this->parent, $this->child, $this->member('teacher')] as $user) {
            $this->actingAs($user);
            $this->post($url, ['student_id' => $sibling->id])->assertForbidden();
            $this->delete("{$url}/{$this->child->id}")->assertForbidden();
        }

        $this->actingAs($this->member('admin', School::create(['name' => 'Other School'])));
        $this->post($url, ['student_id' => $sibling->id])->assertNotFound();
        $this->delete("{$url}/{$this->child->id}")->assertNotFound();
        $this->assertTrue($this->parent->children()->sole()->is($this->child));
    }

    public function test_a_link_needs_an_explicit_student_and_active_accounts_in_the_correct_roles_and_school(): void
    {
        $url = "/people/{$this->parent->id}/children";
        $other = $this->member('student', School::create(['name' => 'Other School']));
        $teacher = $this->member('teacher');
        foreach ([null, $teacher->id, $other->id, $this->parent->id, [$this->child->id]] as $invalid) {
            $this->post($url, ['student_id' => $invalid])->assertSessionHasErrors('student_id');
        }
        $this->post("/people/{$teacher->id}/children", ['student_id' => $this->child->id])->assertNotFound();

        foreach ([$this->child, $this->parent] as $member) {
            $member->update(['active' => false]);
            $this->post($url, ['student_id' => $this->child->id])->assertSessionHasErrors('student_id');
            $member->update(['active' => true]);
        }
        $this->assertDatabaseCount('parent_student', 0);
    }

    public function test_inactive_accounts_can_be_unlinked_and_both_roles_are_protected_until_then(): void
    {
        $this->parent->children()->attach($this->child);

        foreach ([$this->parent, $this->child] as $member) {
            $this->patch("/people/{$member->id}", ['active' => false])->assertSessionHasNoErrors();
            $this->patch("/people/{$member->id}", ['role' => 'teacher'])->assertSessionHasErrors('role');
        }
        $this->delete("/people/{$this->parent->id}/children/{$this->child->id}")->assertSessionHasNoErrors();
        $this->assertDatabaseCount('parent_student', 0);
        $this->patch("/people/{$this->parent->id}", ['role' => 'teacher'])->assertSessionHasNoErrors();
        $this->assertSame('teacher', $this->parent->refresh()->role);
    }
}
