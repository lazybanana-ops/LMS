<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PeopleTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->school = School::create(['name' => 'Hilltop Primary']);
        $this->admin = $this->person('admin');
        $this->actingAs($this->admin);
    }

    public function test_admin_creates_verified_school_account_and_edits_password_and_status(): void
    {
        $this->post('/people', [
            'name' => 'River', 'role' => 'teacher', 'email' => 'River@example.org',
            'password' => 'My-Example-123!', 'school_id' => 997,
        ])->assertSessionHasNoErrors()->assertSessionHas('success');

        $person = User::where('email', 'river@example.org')->sole();
        $this->assertTrue($person->active);
        $this->assertTrue($person->hasVerifiedEmail());
        $this->assertSame($this->school->id, $person->school_id);
        $this->assertTrue(Hash::check('My-Example-123!', $person->password));

        $this->patch("/people/{$person->id}", [
            'name' => 'River Jones', 'password' => '', 'active' => false,
        ])->assertSessionHasNoErrors()->assertSessionHas('success');
        $this->assertFalse($person->refresh()->active);
        $this->assertSame('River Jones', $person->name);
        $this->assertTrue(Hash::check('My-Example-123!', $person->password));

        $this->patch("/people/{$person->id}", [
            'password' => 'Password-Replaced#5', 'active' => true,
        ])->assertSessionHasNoErrors();
        $this->assertTrue($person->refresh()->active);
        $this->assertTrue(Hash::check('Password-Replaced#5', $person->password));
    }

    public function test_admin_cannot_change_own_role_or_status_or_edit_another_school(): void
    {
        $this->patch("/people/{$this->admin->id}", ['role' => 'student'])->assertSessionHasErrors('role');
        $this->patch("/people/{$this->admin->id}", ['active' => false])->assertSessionHasErrors('active');

        $other = User::factory()->create(['school_id' => School::create(['name' => 'West Park'])->id]);
        $this->patch("/people/{$other->id}", ['active' => false])->assertNotFound();
        $this->assertTrue($other->refresh()->active);
        $this->assertTrue($this->admin->refresh()->active);
        $this->assertSame('admin', $this->admin->role);
    }

    public function test_teachers_and_students_cannot_manage_accounts(): void
    {
        foreach (['student', 'teacher'] as $role) {
            $this->actingAs($this->person($role));
            $this->get("/people?search={$this->admin->id}&status=active")->assertForbidden();
            $this->post('/people', [])->assertForbidden();
            $this->post('/people/import', [])->assertForbidden();
            $this->patch("/people/{$this->admin->id}", ['active' => false])->assertForbidden();
        }
    }

    public function test_directory_sorts_the_filtered_school_before_paginating(): void
    {
        $this->get('/people')->assertInertia(fn ($page) => $page
            ->where('filters.sort', 'name')
            ->where('filters.direction', 'asc'));

        foreach (range(1, 12) as $number) {
            $this->person('student')->update(['name' => sprintf('Room %02d', $number)]);
        }
        $this->person('teacher')->update(['name' => 'Room 98']);
        $this->person('student')->update(['name' => 'Unrelated']);
        User::factory()->create([
            'school_id' => School::create(['name' => 'Other'])->id,
            'role' => 'student', 'name' => 'Room 99',
        ]);

        $this->get('/people?search=Room&role=student&sort=name&direction=desc&per_page=10&page=2')
            ->assertOk()->assertInertia(fn ($page) => $page
            ->where('people.total', 12)
            ->where('people.data.0.name', 'Room 02')
            ->where('people.data.1.name', 'Room 01'));
        $this->get('/people?sort=password&direction=random&per_page=1000')
            ->assertSessionHasErrors(['sort', 'direction', 'per_page']);
    }

    public function test_directory_combines_account_filters_and_looks_up_school_ids(): void
    {
        $students = User::factory()->count(2)->unverified()->create([
            'school_id' => $this->school->id, 'role' => 'student', 'active' => false,
        ]);
        $this->person('student')->update(['active' => false]);
        User::factory()->unverified()->create(['school_id' => $this->school->id, 'role' => 'student']);
        $other = User::factory()->unverified()->create([
            'school_id' => School::create(['name' => 'Other'])->id, 'role' => 'student', 'active' => false,
        ]);

        $this->get('/people?role=student&status=inactive&verification=unverified&sort=id&direction=desc')
            ->assertOk()->assertInertia(fn ($page) => $page
            ->where('people.total', 2)
            ->where('people.data.0.id', $students[1]->id)
            ->where('people.data.1.id', $students[0]->id));
        $this->get("/people?search={$this->admin->id}&status=active&verification=verified")
            ->assertInertia(fn ($page) => $page->where('people.total', 1)->where('people.data.0.id', $this->admin->id));
        $this->get("/people?search=%23{$other->id}")
            ->assertInertia(fn ($page) => $page->where('people.total', 0));
        $this->get('/people?status=unknown&verification=any')->assertSessionHasErrors(['status', 'verification']);
    }

    public function test_role_changes_require_removing_enrollment_or_teacher_assignment_first(): void
    {
        $year = $this->school->academicYears()->create([
            'name' => '2026–27', 'starts_on' => '2026-09-01', 'ends_on' => '2027-06-30',
        ]);
        $section = $this->school->sections()->create([
            'name' => 'Blue', 'grade' => 1, 'academic_year_id' => $year->id,
        ]);
        $teacher = $this->person('teacher');
        $student = $this->person('student');
        DB::table('section_teacher')->insert(['section_id' => $section->id, 'teacher_id' => $teacher->id]);
        DB::table('enrollments')->insert(['section_id' => $section->id, 'student_id' => $student->id]);

        $this->patch("/people/{$teacher->id}", ['role' => 'admin'])->assertSessionHasErrors('role');
        $this->patch("/people/{$student->id}", ['role' => 'teacher'])->assertSessionHasErrors('role');
        $this->assertSame('teacher', $teacher->refresh()->role);
        $this->assertSame('student', $student->refresh()->role);
    }

    public function test_disable_revokes_existing_database_sessions_and_reset_links(): void
    {
        config(['session.driver' => 'database']);
        $user = $this->person('student');
        DB::table('sessions')->insert([
            'id' => 'test-session', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time(),
        ]);
        DB::table('password_reset_tokens')->insert(['email' => $user->email, 'token' => 'reset']);

        $this->patch("/people/{$user->id}", ['active' => false])->assertSessionHasNoErrors();
        $this->assertDatabaseMissing('sessions', ['id' => 'test-session']);
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => $user->email]);
        $this->assertNull($user->refresh()->remember_token);
    }

    public function test_verified_accounts_import_from_quoted_csv_and_use_hashed_passwords(): void
    {
        $csv = "\xEF\xBB\xBFname,email,role,password\r\n"
            ."\"Smith, Robin\",Robin@example.org,teacher,Starter-2026!\r\n"
            ."Casey,casey@example.org,student,Starter-2027!\r\n";
        $this->post('/people/import', ['file' => UploadedFile::fake()->createWithContent('school.csv', $csv)])
            ->assertSessionHasNoErrors()->assertSessionHas('success');
        $person = User::where('email', 'robin@example.org')->sole();
        $this->assertSame('Smith, Robin', $person->name);
        $this->assertSame('teacher', $person->role);
        $this->assertTrue(Hash::check('Starter-2026!', $person->password));
        $this->assertSame(3, $this->school->users()->whereNotNull('email_verified_at')->count());
    }

    public function test_csv_import_rejects_invalid_rows_and_duplicates_without_partial_writes(): void
    {
        $csv = "name,email,role,password\nSky,sky@example.org,student,Initial-2026!\n";
        foreach ([
            'Too,few,fields',
            'Sky Two,SKY@example.org,teacher,Initial-2027!',
            'Bad,bad@example.org,unknown,Initial-2027!',
            'Bad,bad@example.org,student,weak',
            "Duplicate,{$this->admin->email},admin,Initial-2027!",
        ] as $invalid) {
            $this->post('/people/import', ['file' => UploadedFile::fake()->createWithContent('school.csv', $csv.$invalid)])
                ->assertSessionHasErrors('file');
            $this->assertDatabaseCount('users', 1);
            $this->assertStringNotContainsString('Initial-2026!', serialize(session()->all()));
        }
    }

    public function test_bulk_updates_and_deletes_only_selected_accounts(): void
    {
        $first = $this->person('student');
        $second = $this->person('teacher');
        $selection = ['ids' => [$first->id, $second->id]];
        $this->patch('/people', $selection + ['active' => false])->assertSessionHasNoErrors();
        $this->assertFalse($first->refresh()->active);
        $this->assertFalse($second->refresh()->active);
        $this->patch('/people', $selection + ['role' => 'parent'])->assertSessionHasNoErrors();
        $this->assertSame('parent', $first->refresh()->role);
        $this->assertSame('parent', $second->refresh()->role);
        $this->assertFalse($second->active);

        $this->delete('/people', $selection)->assertSessionHasNoErrors();
        $this->assertModelMissing($first);
        $this->assertModelMissing($second);
        $this->assertModelExists($this->admin);
    }

    public function test_bulk_changes_require_school_admin_and_exclude_self_and_other_schools(): void
    {
        $teacher = $this->person('teacher');
        $other = User::factory()->create(['school_id' => School::create(['name' => 'Other'])->id]);
        foreach (['patch', 'delete'] as $method) {
            $this->actingAs($this->admin);
            $this->{$method}('/people', ['ids' => [$this->admin->id], 'active' => false])->assertSessionHasErrors('ids.0');
            $this->{$method}('/people', ['ids' => [$teacher->id, $other->id], 'active' => false])->assertNotFound();
            $this->actingAs($teacher)->{$method}('/people', ['ids' => [$this->admin->id], 'active' => false])->assertForbidden();
        }
        $this->assertTrue($teacher->refresh()->active);
        $this->assertTrue($other->refresh()->active);
        $this->assertTrue($this->admin->refresh()->active);
    }

    public function test_linked_account_blocks_the_whole_batch(): void
    {
        $student = $this->person('student');
        $linked = $this->person('student');
        $this->person('parent')->children()->attach($linked);
        $selection = ['ids' => [$student->id, $linked->id]];
        $this->patch('/people', $selection + ['role' => 'teacher'])->assertSessionHasErrors('role');
        $this->assertSame('student', $student->refresh()->role);
        $this->delete('/people', $selection)->assertSessionHasErrors('ids');
        $this->assertModelExists($student);
        $this->assertModelExists($linked);
    }

    private function person(string $role): User
    {
        return User::factory()->create(['school_id' => $this->school->id, 'role' => $role, 'active' => true]);
    }
}
