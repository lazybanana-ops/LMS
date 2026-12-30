<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\Competency;
use App\Models\School;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LearningMapTest extends TestCase
{
    use RefreshDatabase;

    private School $school;

    private AcademicYear $year;

    private Section $section;

    private Competency $goal;

    private User $parent;

    private User $child;

    private User $teacher;

    protected function setUp(): void
    {
        parent::setUp();
        $this->school = School::create(['name' => 'North Elementary']);
        $this->year = $this->year($this->school);
        $this->section = $this->school->sections()->create([
            'grade' => 3, 'name' => 'Cedar', 'academic_year_id' => $this->year->id,
        ]);
        $this->goal = $this->goal($this->school);
        $this->parent = $this->member('parent');
        $this->teacher = $this->member('teacher');
        $this->child = $this->member('student');
        $this->parent->children()->attach($this->child);
        $this->section->teachers()->attach($this->teacher);
        $this->section->students()->attach($this->child);
    }

    private function member(string $role): User
    {
        return User::factory()->create(['school_id' => $this->school->id, 'role' => $role]);
    }

    private function year(School $school, int $start = 2026): AcademicYear
    {
        return $school->academicYears()->create([
            'name' => 'Year '.$start, 'starts_on' => "$start-01-01", 'ends_on' => "$start-12-31", 'is_current' => true,
        ]);
    }

    private function goal(School $school, int $grade = 3): Competency
    {
        return $school->subjects()->create(['grade' => $grade, 'name' => 'Math', 'code' => 'MATH'])
            ->competencies()->create(['description' => 'Count equal groups.']);
    }

    private function record(array $changes = []): TestResponse
    {
        return $this->patch('/learning-maps/progress', $changes + [
            'student_id' => $this->child->id, 'competency_id' => $this->goal->id,
            'section_id' => $this->section->id, 'status' => 'mastered',
        ]);
    }

    public function test_the_same_progress_is_visible_to_the_teacher_student_and_linked_family_only(): void
    {
        $this->section->students()->attach($this->member('student'));
        $this->goal($this->school, 4);
        $this->goal(School::create(['name' => 'Other']));
        $this->actingAs($this->teacher);
        $this->record(['status' => 'practicing'])->assertSessionHasNoErrors()->assertRedirect();
        $this->record()->assertSessionHasNoErrors()->assertRedirect();
        $this->assertDatabaseCount('competency_progress', 1);
        $this->get('/learning-maps?student='.$this->child->id)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->has('learning.students', 2)->where("learning.progress.{$this->goal->id}", 'mastered'));

        foreach ([$this->child, $this->parent] as $viewer) {
            $this->actingAs($viewer)->get('/learning-maps')->assertOk()->assertInertia(fn (Assert $page) => $page
                ->has('learning.subjects', 1)->has('learning.students', 1)
                ->where('learning.student.id', $this->child->id)
                ->missing('learning.student.email')->missing('learning.students.0.pivot')
                ->missing('learning.section.students')->where('learning.teachers.0', $this->teacher->name)
                ->where("learning.progress.{$this->goal->id}", 'mastered'));
        }
        $this->actingAs($this->teacher);
        $this->record(['status' => 'not_started'])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('competency_progress', 0);
    }

    public function test_parent_can_switch_linked_children_but_never_browse_the_class(): void
    {
        $sibling = $this->member('student');
        $other = $this->member('student');
        $this->section->students()->attach([$other->id, $sibling->id]);
        $this->parent->children()->attach($sibling);
        $this->actingAs($this->teacher);
        $this->record()->assertSessionHasNoErrors();
        $this->actingAs($this->parent);
        $this->get('/dashboard?student='.$sibling->id)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->has('learning.students', 2)->where('learning.student.id', $sibling->id)
            ->where('learning.section.name', 'Cedar')->has('learning.progress', 0)->missing('sections'));
        foreach (['/dashboard', '/learning-maps'] as $url) {
            $this->get($url.'?student='.$other->id)->assertNotFound();
        }
        foreach (['/sections', '/sections/'.$this->section->id, '/people', '/subjects'] as $url) {
            $this->get($url)->assertForbidden();
        }
        $this->parent->children()->detach($this->child);
        $sibling->update(['active' => false]);
        $this->get('/learning-maps?student='.$this->child->id)->assertNotFound();
        $this->get('/dashboard')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->has('learning.students', 0)->has('learning.subjects', 0)->where('learning.section', null));
        $this->actingAs($this->child)->get('/learning-maps?student='.$other->id)->assertNotFound();
    }

    public function test_progress_requires_the_assigned_teacher_active_student_and_correct_grade_and_school(): void
    {
        foreach ([$this->parent, $this->child, $this->member('admin')] as $user) {
            $this->actingAs($user);
            $this->record()->assertForbidden();
        }
        $this->actingAs($this->member('teacher'));
        $this->get('/learning-maps?section='.$this->section->id)->assertNotFound();
        $this->record()->assertNotFound();
        $this->actingAs($this->teacher);
        $this->record(['status' => 'invalid'])->assertSessionHasErrors('status');
        $this->record(['student_id' => $this->member('student')->id])->assertNotFound();
        $this->record(['competency_id' => $this->goal($this->school, 4)->id])->assertNotFound();
        $this->record(['competency_id' => $this->goal(School::create(['name' => 'Elm']))->id])->assertNotFound();
        $this->child->update(['active' => false]);
        $this->record()->assertNotFound();
        $this->assertDatabaseCount('competency_progress', 0);
    }

    public function test_progress_survives_a_section_transfer_and_prevents_removing_its_school_year(): void
    {
        $this->actingAs($this->teacher);
        $this->record()->assertSessionHasNoErrors();
        $this->section->students()->detach();
        $this->section->teachers()->detach();
        $this->section->delete();

        $this->actingAs($this->member('admin'))->delete('/academic-years/'.$this->year->id)
            ->assertSessionHasErrors('year');
        $this->school->sections()->create(['name' => 'Birch', 'grade' => 3, 'academic_year_id' => $this->year->id])
            ->students()->attach($this->child);

        $this->actingAs($this->parent)->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('learning.section.name', 'Birch')
            ->where("learning.progress.{$this->goal->id}", 'mastered'));
    }

    public function test_goals_and_periods_are_shared_but_progress_and_schedule_do_not_carry_over(): void
    {
        $periodData = ['name' => 'Term 1', 'starts_on' => '2026-01-01', 'ends_on' => '2026-03-31'];
        $period = $this->year->gradingPeriods()->create($periodData);
        $other = $this->year(School::create(['name' => 'Elm']))->gradingPeriods()->create($periodData);
        $url = "/competencies/{$this->goal->id}/period";
        $input = ['academic_year_id' => $this->year->id, 'grading_period_id' => $period->id];
        $this->actingAs($this->teacher)->patch($url, $input)->assertForbidden();
        $this->record()->assertSessionHasNoErrors();
        $this->actingAs($this->member('admin'));
        $this->patch($url, ['grading_period_id' => $other->id] + $input)->assertSessionHasErrors('grading_period_id');
        $this->patch($url, $input)->assertSessionHasNoErrors();
        $this->get('/learning-maps?grade=3')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where("learning.schedule.{$this->goal->id}", $period->id)->has('learning.progress', 0));
        $this->delete('/competencies/'.$this->goal->id)->assertSessionHasErrors('competency');
        $this->put('/subjects/'.$this->goal->subject_id, [
            'grade' => 4, 'name' => 'Math', 'code' => 'MATH',
        ])->assertSessionHasErrors('grade');
        $this->actingAs($this->parent)->get('/learning-maps')->assertInertia(fn (Assert $page) => $page
            ->where("learning.schedule.{$this->goal->id}", $period->id));
        $this->year->update(['is_current' => false]);
        $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('learning.year', null));
        $next = $this->year($this->school, 2027);
        $this->school->sections()->create(['name' => 'Pine', 'grade' => 3, 'academic_year_id' => $next->id])
            ->students()->attach($this->child);
        $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->has('learning.progress', 0)->has('learning.schedule', 0)->has('learning.subjects', 1));
        $this->actingAs($this->teacher);
        $this->record()->assertNotFound();
    }
}
