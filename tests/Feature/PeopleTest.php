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
            $this->post('/people', [])->assertForbidden();
            $this->post('/people/import', [])->assertForbidden();
            $this->patch("/people/{$this->admin->id}", ['active' => false])->assertForbidden();
        }
    }

    public function test_directory_sorts_the_filtered_school_before_paginating(): void
    {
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

    private function person(string $role): User
    {
        return User::factory()->create(['school_id' => $this->school->id, 'role' => $role, 'active' => true]);
    }
}
