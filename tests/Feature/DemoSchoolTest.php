<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DemoSchoolTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_reuses_the_original_accounts_and_assigns_graded_work_once(): void
    {
        Storage::fake('local');
        $school = School::create(['name' => 'Demo School']);
        $original = $school->subjects()->create(['name' => 'Music', 'code' => 'MUS', 'grade' => 1]);
        $goal = $original->competencies()->create(['description' => 'Keep a steady beat.', 'position' => 1]);
        $accounts = [];
        foreach (User::ROLES as $role) {
            $accounts[$role] = User::factory()->create(['school_id' => $school->id, 'role' => $role]);
        }
        $accounts['parent']->children()->attach($accounts['student']);

        $this->seed();
        $count = $school->users()->count();
        $this->seed();
        $this->assertSame($count, $school->users()->count());
        $this->assertDatabaseCount('class_posts', 12);
        $this->assertSame(12, DB::table('class_posts')->join('subjects', 'subjects.id', '=', 'class_posts.subject_id')
            ->where('subjects.name', 'Science')->where('subjects.school_id', $school->id)->count());
        $this->assertDatabaseCount('class_post_section', 12);
        $this->assertDatabaseCount('quiz_submissions', 3);
        $this->assertSame(6, $school->sections()->count());
        $this->assertSame(19, $school->subjects()->count());
        $this->assertTrue($original->competencies()->sole()->is($goal));
        $this->assertDatabaseMissing('competency_progress', ['competency_id' => $goal->id]);
        $maple = $school->sections()->where('grade', 1)->sole();
        $this->assertTrue($maple->teachers()->sole()->is($accounts['teacher']));
        $this->assertTrue($maple->students()->whereKey($accounts['student']->id)->exists());
        $this->assertSame(2, $accounts['parent']->children()->count());

        $students = $school->users()->where('role', 'student')->count();
        $this->assertDatabaseCount('enrollments', $students);
        $this->assertDatabaseCount('class_challenges', 6);
        $this->assertDatabaseCount('game_rounds', 54);
        $this->assertDatabaseCount('curriculum_schedule', 72);
        $this->assertDatabaseHas('class_posts', ['title' => 'Grade 1 plant science practice', 'kind' => 'quizzes']);
        $this->assertDatabaseHas('class_posts', ['title' => 'Grade 1 plant observation guide', 'kind' => 'materials']);
        Storage::disk('local')->assertExists('class-posts/'.$school->id.'/sample-grade-1-plant-guide.pdf');
        $this->assertStringStartsWith(
            '%PDF-1.4',
            Storage::disk('local')->get('class-posts/'.$school->id.'/sample-grade-1-plant-guide.pdf'),
        );

        $progress = DB::table('competency_progress as progress')
            ->join('competencies', 'competencies.id', '=', 'progress.competency_id')
            ->join('subjects', 'subjects.id', '=', 'competencies.subject_id')
            ->join('enrollments', 'enrollments.student_id', '=', 'progress.student_id')
            ->join('sections', 'sections.id', '=', 'enrollments.section_id')
            ->join('section_teacher', 'section_teacher.section_id', '=', 'sections.id')
            ->whereColumn('section_teacher.teacher_id', 'progress.teacher_id')
            ->whereColumn('subjects.grade', 'sections.grade')
            ->select('progress.student_id', 'subjects.id')->distinct()->get();
        $this->assertSame(3 * $students, $progress->count());
    }
}
