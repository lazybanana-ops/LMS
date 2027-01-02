<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\School;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SchoolStructureTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private const YEAR = [
        'name' => '2026–27',
        'starts_on' => '2026-08-01',
        'ends_on' => '2027-06-30',
        'is_current' => true,
    ];

    protected function setUp(): void
    {
        parent::setUp();

        $this->school = School::create(['name' => 'Oak School']);
        $this->actingAs($this->member('admin'));
    }

    private function member(string $role, ?School $school = null): User
    {
        return User::factory()->create([
            'school_id' => ($school ?? $this->school)->id,
            'role' => $role,
            'active' => true,
            'email_verified_at' => now(),
        ]);
    }

    private function section(AcademicYear $year, string $name): Section
    {
        return $this->school->sections()->create([
            'academic_year_id' => $year->id,
            'name' => $name,
            'grade' => 3,
        ]);
    }

    public function test_only_an_admin_can_edit_their_own_school(): void
    {
        $other = School::create(['name' => 'Elm School']);
        $input = ['school_id' => $other->id, 'name' => 'Oak Elementary', 'timezone' => 'Asia/Manila'];
        $this->put('/school', $input)->assertSessionHasNoErrors()->assertRedirect();
        $this->assertSame('Oak Elementary', $this->school->fresh()->name);
        $this->assertSame('Elm School', $other->fresh()->name);

        $this->put('/school', ['name' => 'Oak', 'timezone' => 'Neverland'])->assertSessionHasErrors('timezone');
        foreach (['teacher', 'student'] as $role) {
            $this->actingAs($this->member($role));
            $this->put('/school', $input)->assertForbidden();
            $this->post('/academic-years', self::YEAR)->assertForbidden();
            $this->put('/sections/1/roster', [])->assertForbidden();
            $this->getJson('/sections/1/roster?role=student')->assertForbidden();
            $this->patch('/sections/1/roster', [])->assertForbidden();
            $this->post('/subjects', [])->assertForbidden();
        }
    }

    public function test_year_and_period_dates_stay_consistent(): void
    {
        $this->post('/academic-years', self::YEAR)->assertSessionHasNoErrors()->assertRedirect();
        $year = $this->school->academicYears()->sole();
        $this->post('/academic-years', ['name' => 'Overlap'] + self::YEAR)->assertSessionHasErrors('starts_on');
        $this->post('/academic-years', [
            'name' => '2027–28', 'starts_on' => '2027-08-01', 'ends_on' => '2028-06-30', 'is_current' => true,
        ])->assertSessionHasNoErrors();
        $this->assertFalse($year->fresh()->is_current);
        $this->assertSame(1, $this->school->academicYears()->where('is_current', true)->count());

        $data = [
            'academic_year_id' => $year->id, 'name' => 'Fall', 'starts_on' => '2026-08-01', 'ends_on' => '2026-12-20',
        ];
        $this->post('/grading-periods', ['starts_on' => '2026-07-01'] + $data)->assertSessionHasErrors('starts_on');
        $this->post('/grading-periods', $data)->assertSessionHasNoErrors();
        $period = $year->gradingPeriods()->sole();
        $this->post('/grading-periods', ['name' => 'Overlap'] + $data)->assertSessionHasErrors('starts_on');
        $this->put("/academic-years/{$year->id}", ['starts_on' => '2026-09-01'] + self::YEAR)->assertSessionHasErrors('starts_on');
        $this->delete("/academic-years/{$year->id}")->assertSessionHasErrors('year');
        $this->put("/grading-periods/{$period->id}", ['name' => 'Term one'] + $data)->assertSessionHasNoErrors();
        $this->assertSame('Term one', $period->fresh()->name);
        $this->delete("/grading-periods/{$period->id}")->assertSessionHasNoErrors();
        $this->delete("/academic-years/{$year->id}")->assertSessionHasNoErrors();
        $this->assertModelMissing($year);
    }

    public function test_roster_pages_and_changes_are_scoped_and_preserve_unseen_members(): void
    {
        $year = $this->school->academicYears()->create(self::YEAR);
        $section = $this->section($year, 'Sun');
        $url = "/sections/{$section->id}";
        $students = User::factory()->count(21)->create(['school_id' => $this->school->id, 'role' => 'student', 'active' => true]);
        $section->students()->attach($students->modelKeys());
        $student = $this->member('student');
        $teacher = $this->member('teacher');
        $otherSchool = School::create(['name' => 'Elm']);
        $other = $this->member('student', $otherSchool);
        $this->section($year, 'Moon')->students()->attach($this->member('student')->id);

        $this->get($url)->assertInertia(fn ($page) => $page->missing('candidates')
            ->has('section.students', 20)->where('section.students_count', 21));
        $this->get($url.'?students_page=2')->assertInertia(fn ($page) => $page->has('section.students', 1));
        $this->getJson($url.'/roster?role=student')->assertOk()->assertJsonCount(10, 'data')
            ->assertJsonPath('data.0.assigned', true)->assertJsonPath('hasMore', true);
        $this->getJson($url.'/roster?role=student&page=3')->assertJsonCount(2, 'data')
            ->assertJsonPath('data.1.id', $student->id)->assertJsonPath('hasMore', false);
        $this->getJson($url.'/roster?role=teacher')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $teacher->id);
        $this->getJson($url.'/roster?role=student&search='.urlencode($student->email))->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.assigned', false);

        $changes = ['student_ids' => [$student->id], 'teacher_ids' => [$teacher->id], 'remove_ids' => [$students->first()->id]];
        $this->patch($url.'/roster', ['remove_ids' => [$other->id]] + $changes)->assertSessionHasErrors('remove_ids');
        $this->assertFalse($section->teachers()->exists());
        $this->patch($url.'/roster', $changes)->assertSessionHasNoErrors();
        $this->assertEqualsCanonicalizing([...$students->slice(1)->modelKeys(), $student->id], $section->students()->pluck('users.id')->all());
        $this->assertTrue($section->teachers()->sole()->is($teacher));
        $this->actingAs($this->member('admin', $otherSchool));
        $this->getJson($url.'/roster?role=student')->assertNotFound();
        $this->patch($url.'/roster', $changes)->assertNotFound();
    }

    public function test_roster_changes_are_atomic_and_require_valid_roles_and_school_membership(): void
    {
        $year = $this->school->academicYears()->create(self::YEAR);
        $data = ['name' => 'Sun', 'academic_year_id' => $year->id, 'grade' => 3];
        $this->post('/sections', ['grade' => 7] + $data)->assertSessionHasErrors('grade');
        $this->post('/sections', $data)->assertSessionHasNoErrors()->assertRedirect();
        $this->post('/sections', $data)->assertSessionHasErrors('name');
        $section = $this->school->sections()->sole();
        $teacher = $this->member('teacher');
        $student = $this->member('student');
        $other = $this->member('student', School::create(['name' => 'Elm School']));
        $roster = ['teacher_ids' => [$teacher->id], 'student_ids' => [$student->id]];
        $url = "/sections/{$section->id}/roster";

        $this->put($url, $roster)->assertSessionHasNoErrors()->assertRedirect();
        $this->assertTrue($teacher->is($section->teachers()->sole()));
        $this->assertTrue($student->is($section->students()->sole()));
        $this->put($url, ['teacher_ids' => [], 'student_ids' => [$other->id]])->assertSessionHasErrors('student_ids');
        $this->put($url, ['teacher_ids' => [$student->id]] + $roster)->assertSessionHasErrors('teacher_ids');
        $this->put($url, ['teacher_ids' => []])->assertSessionHasErrors('student_ids');
        $this->assertTrue($teacher->is($section->teachers()->sole()));
        $this->assertTrue($student->is($section->students()->sole()));

        $second = $this->section($year, 'Moon');
        $this->put("/sections/{$second->id}/roster", $roster)->assertSessionHasErrors('student_ids');
        $this->assertSame(0, $second->teachers()->count());
        $this->delete("/sections/{$section->id}")->assertSessionHasErrors('section');

        $student->update(['active' => false]);
        $this->put($url, $roster)->assertSessionHasNoErrors();
        $this->put($url, ['teacher_ids' => [], 'student_ids' => []])->assertSessionHasNoErrors();
        $this->put($url, $roster)->assertSessionHasErrors('student_ids');
        $this->delete("/sections/{$section->id}")->assertSessionHasNoErrors();
        $this->assertModelMissing($section);
    }

    public function test_subject_codes_are_unique_per_grade_and_competencies_protect_the_parent(): void
    {
        $data = ['name' => 'Mathematics', 'grade' => 3, 'code' => 'math'];
        $this->post('/subjects', $data)->assertSessionHasNoErrors()->assertRedirect();
        $subject = $this->school->subjects()->sole();
        $this->assertSame('MATH', $subject->code);
        $this->post('/subjects', ['code' => 'MATH'] + $data)->assertSessionHasErrors('code');
        $this->post('/subjects', ['grade' => 4] + $data)->assertSessionHasNoErrors();
        $this->post('/competencies', ['subject_id' => $subject->id, 'description' => 'Identify thirds.'])->assertSessionHasNoErrors();
        $skill = $subject->competencies()->sole();
        $this->delete("/subjects/{$subject->id}")->assertSessionHasErrors('subject');
        $this->put("/competencies/{$skill->id}", [
            'subject_id' => $subject->id, 'description' => 'Identify quarters.',
        ])->assertSessionHasNoErrors();
        $this->assertSame('Identify quarters.', $skill->fresh()->description);
        $this->delete("/competencies/{$skill->id}")->assertSessionHasNoErrors();
        $this->delete("/subjects/{$subject->id}")->assertSessionHasNoErrors();
        $this->assertModelMissing($subject);
    }

    public function test_an_admin_cannot_reference_or_delete_another_schools_records(): void
    {
        $other = School::create(['name' => 'Elm School']);
        $year = $other->academicYears()->create(self::YEAR);
        $period = $year->gradingPeriods()->create([
            'name' => 'Fall', 'starts_on' => '2026-08-01', 'ends_on' => '2026-12-01',
        ]);
        $subject = $other->subjects()->create(['grade' => 3, 'name' => 'Music', 'code' => 'MUS']);
        $skill = $subject->competencies()->create(['description' => 'Read notes.']);
        $this->post('/sections', ['name' => 'Sun', 'grade' => 3, 'academic_year_id' => $year->id])
            ->assertSessionHasErrors('academic_year_id');
        $this->post('/competencies', ['subject_id' => $subject->id, 'description' => 'Write notes.'])
            ->assertSessionHasErrors('subject_id');
        $this->delete("/grading-periods/{$period->id}")->assertNotFound();
        $this->delete("/academic-years/{$year->id}")->assertNotFound();
        $this->delete("/competencies/{$skill->id}")->assertNotFound();
        $this->delete("/subjects/{$subject->id}")->assertNotFound();
        $this->assertModelExists($period);
        $this->assertModelExists($skill);
    }
}
