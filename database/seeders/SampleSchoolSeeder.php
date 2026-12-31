<?php

namespace Database\Seeders;

use App\Learning\MiniGames;
use App\Learning\StudentPet;
use App\Models\AcademicYear;
use App\Models\School;
use App\Models\Section;
use App\Models\User;
use Carbon\CarbonImmutable;
use Faker\Factory as Faker;
use Faker\Generator;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SampleSchoolSeeder extends Seeder
{
    private const SECTION_NAMES = ['Maple', 'Willow', 'Cedar', 'Aspen', 'Birch', 'Oak'];

    /** @var array<int, array<string, list<string>>> */
    private const LEARNING_PATHS = [
        1 => [
            'Mathematics' => ['Count and write numbers to 100.', 'Add and subtract within 20.', 'Compare two-digit numbers.', 'Recognize equal groups.'],
            'English' => ['Read common consonant-vowel-consonant words.', 'Identify the main idea in a short story.', 'Write a complete sentence.', 'Use capital letters and end punctuation.'],
            'Science' => ['Describe the needs of plants and animals.', 'Observe daily weather.', 'Sort objects by their properties.', 'Explain how light helps us see.'],
        ],
        2 => [
            'Mathematics' => ['Add within 100 using place value.', 'Subtract within 100.', 'Model multiplication with arrays.', 'Measure and compare lengths.'],
            'English' => ['Retell a story in order.', 'Use context to learn a new word.', 'Write a paragraph with a clear topic.', 'Compare two characters.'],
            'Science' => ['Describe how plants grow.', 'Compare solids and liquids.', 'Explain how land and water shape a place.', 'Record observations in a table.'],
        ],
        3 => [
            'Mathematics' => ['Multiply equal groups.', 'Divide objects into equal groups.', 'Represent fractions on a number line.', 'Read and compare bar graphs.'],
            'English' => ['Find evidence that supports an answer.', 'Describe how a character changes.', 'Write an informative paragraph.', 'Use reference tools to check spelling.'],
            'Science' => ['Describe how forces move objects.', 'Compare life cycles.', 'Identify patterns in the sky.', 'Explain how plants depend on their environment.'],
        ],
        4 => [
            'Mathematics' => ['Multiply multi-digit numbers.', 'Divide and interpret remainders.', 'Find equivalent fractions.', 'Classify angles and shapes.'],
            'English' => ['Summarize an informational text.', 'Explain a theme with text evidence.', 'Organize a research paragraph.', 'Choose precise words for an audience.'],
            'Science' => ['Model how energy moves.', 'Describe how waves carry information.', 'Compare ecosystems.', 'Use measurements to support a claim.'],
        ],
        5 => [
            'Mathematics' => ['Add and subtract fractions.', 'Multiply fractions by whole numbers.', 'Read decimals to the thousandths.', 'Plot points on a coordinate grid.'],
            'English' => ['Compare accounts of the same event.', 'Use evidence to support an inference.', 'Write a multi-paragraph opinion.', 'Revise a draft for clarity.'],
            'Science' => ['Describe how matter changes.', 'Model the water cycle.', 'Compare the positions of Earth and the Sun.', 'Plan a fair investigation.'],
        ],
        6 => [
            'Mathematics' => ['Divide fractions by fractions.', 'Use ratios and unit rates.', 'Evaluate numerical expressions.', 'Summarize a data set.'],
            'English' => ['Trace a claim across a text.', 'Compare point of view and evidence.', 'Write a clear argument.', 'Revise sentence structure for effect.'],
            'Science' => ['Explain how cells support life.', 'Compare motion and forces.', 'Describe how matter cycles through ecosystems.', 'Use evidence to explain an Earth system.'],
        ],
    ];

    /** @var array<string, string> */
    private const SUBJECT_CODES = [
        'Mathematics' => 'MATH',
        'English' => 'ENG',
        'Science' => 'SCI',
    ];

    public function run(School $school): void
    {
        $faker = Faker::create('en_US');
        $yearStart = now()->month >= 7
            ? now()->toImmutable()->startOfYear()->addMonths(6)
            : now()->toImmutable()->subYear()->startOfYear()->addMonths(6);
        $yearEnd = $yearStart->addYear()->subDay();
        $year = $school->academicYears()->create([
            'name' => $yearStart->year.'–'.$yearEnd->year,
            'starts_on' => $yearStart->toDateString(),
            'ends_on' => $yearEnd->toDateString(),
            'is_current' => true,
        ]);
        $periods = $this->createPeriods($year, $yearStart);
        $gameGenerator = app(MiniGames::class);
        $pet = app(StudentPet::class);
        // Keep the original demo logins and place that family in Maple.
        $accounts = $school->users()->where('active', true)->get()->keyBy('role');

        foreach (self::SECTION_NAMES as $index => $sectionName) {
            $grade = $index + 1;
            $section = $school->sections()->create([
                'academic_year_id' => $year->id,
                'name' => $sectionName,
                'grade' => $grade,
            ]);
            $teacher = ($grade === 1 ? $accounts->get('teacher') : null)
                ?? $this->createUser($faker, $school, 'teacher', "teacher$grade", $index);
            $section->teachers()->attach($teacher);

            $studentCount = $grade === 1 ? 12 : $faker->numberBetween(13, 18);
            $students = [];
            for ($number = 1; $number <= $studentCount; $number++) {
                $students[] = ($grade === 1 && $number === 1 ? $accounts->get('student') : null)
                    ?? $this->createUser($faker, $school, 'student', "student$grade", $number);
            }
            $section->students()->attach(array_column($students, 'id'));

            $parent = ($grade === 1 ? $accounts->get('parent') : null)
                ?? $this->createUser($faker, $school, 'parent', "parent$grade", 1);
            $parent->children()->syncWithoutDetaching([$students[0]->id, $students[1]->id]);

            // Enrollment assigns every subject for this grade to the whole class.
            $competencies = $this->createLearningPaths($school, $grade, $year->id, $periods);
            $this->createProgress($faker, $year->id, $teacher, $students, $competencies, $pet);
            $this->createPetProfiles($faker, $school, array_slice($students, 0, 3));

            $challengeId = DB::table('class_challenges')->insertGetId([
                'section_id' => $section->id,
                'academic_year_id' => $year->id,
                'title' => "Grade $grade learning quest",
                'target' => 50,
                'created_at' => now()->subDays(7),
                'updated_at' => now()->subDays(7),
            ]);
            $this->createGameRounds($faker, $section, $year->id, $challengeId, array_slice($students, 0, 4), $pet);
            $this->createInProgressRound($section, $year->id, $challengeId, $students[0], $gameGenerator);
        }

        app(ClassBoardExamplesSeeder::class)->run($school);
    }

    /** @return list<int> */
    private function createPeriods(AcademicYear $year, CarbonImmutable $yearStart): array
    {
        $periods = [];
        foreach (range(0, 3) as $index) {
            $start = $yearStart->addMonths($index * 3);
            $end = $start->addMonths(3)->subDay();
            $periods[] = $year->gradingPeriods()->create([
                'name' => 'Quarter '.($index + 1),
                'starts_on' => $start->toDateString(),
                'ends_on' => $end->toDateString(),
            ])->id;
        }

        return $periods;
    }

    private function createUser(Generator $faker, School $school, string $role, string $prefix, int $number): User
    {
        return User::factory()->create([
            'school_id' => $school->id,
            'role' => $role,
            'name' => $faker->name(),
            'email' => "$prefix.$number.$school->id@example.test",
            'password' => Str::random(36),
        ]);
    }

    /**
     * @param  list<int>  $periods
     * @return list<int>
     */
    private function createLearningPaths(School $school, int $grade, int $yearId, array $periods): array
    {
        $competencyIds = [];
        foreach (self::LEARNING_PATHS[$grade] as $subjectName => $goals) {
            $code = self::SUBJECT_CODES[$subjectName].$grade;
            if ($school->subjects()->where('grade', $grade)
                ->where(fn ($query) => $query->where('code', $code)->orWhere('name', $subjectName))->exists()) {
                continue;
            }
            $subject = $school->subjects()->create([
                'name' => $subjectName,
                'code' => $code,
                'grade' => $grade,
            ]);
            foreach ($goals as $index => $description) {
                $competency = $subject->competencies()->create([
                    'description' => $description,
                    'position' => $index + 1,
                ]);
                $competencyIds[] = $competency->id;
                DB::table('curriculum_schedule')->insert([
                    'academic_year_id' => $yearId,
                    'competency_id' => $competency->id,
                    'grading_period_id' => $periods[$index],
                ]);
            }
        }

        return $competencyIds;
    }

    /** @param list<User> $students
     * @param  list<int>  $competencyIds
     */
    private function createProgress(Generator $faker, int $yearId, User $teacher, array $students, array $competencyIds, StudentPet $pet): void
    {
        foreach ($students as $studentIndex => $student) {
            foreach ($competencyIds as $goalIndex => $competencyId) {
                $pattern = ($studentIndex + $goalIndex) % 5;
                $status = $pattern < 2 ? 'mastered' : ($pattern === 2 ? 'practicing' : null);
                if ($status === null) {
                    continue;
                }

                $updatedAt = now()->subDays($faker->numberBetween(1, 45));
                DB::table('competency_progress')->insert([
                    'academic_year_id' => $yearId,
                    'student_id' => $student->id,
                    'competency_id' => $competencyId,
                    'teacher_id' => $teacher->id,
                    'status' => $status,
                    'created_at' => $updatedAt,
                    'updated_at' => $updatedAt,
                ]);
                if ($status === 'mastered') {
                    $pet->award($student, 'goal', $yearId, $competencyId);
                }
            }
        }
    }

    /** @param list<User> $students */
    private function createPetProfiles(Generator $faker, School $school, array $students): void
    {
        foreach ($students as $student) {
            DB::table('student_pets')->insertOrIgnore([
                'school_id' => $school->id,
                'student_id' => $student->id,
                'species' => $faker->randomElement(['cat', 'dog', 'bunny']),
                'name' => $faker->randomElement(['Sunny', 'Pip', 'Mochi', 'Coco', 'Bean', 'Bubbles']),
                'color' => $faker->randomElement(['honey', 'peach', 'lilac', 'mint']),
                'accessory' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    /** @param list<User> $students */
    private function createGameRounds(Generator $faker, Section $section, int $yearId, int $challengeId, array $students, StudentPet $pet): void
    {
        foreach ($students as $studentIndex => $student) {
            foreach (['math', 'words'] as $gameIndex => $game) {
                $score = $faker->numberBetween(3, 5);
                $playedAt = now()->subDays(6 - $studentIndex)->subHours($gameIndex + 1);
                $roundId = DB::table('game_rounds')->insertGetId([
                    'section_id' => $section->id,
                    'academic_year_id' => $yearId,
                    'student_id' => $student->id,
                    'challenge_id' => $challengeId,
                    'game' => $game,
                    'questions' => null,
                    'answered' => MiniGames::LENGTH,
                    'score' => $score,
                    'stars' => $score,
                    'created_at' => $playedAt,
                    'updated_at' => $playedAt,
                ]);
                $pet->award($student, 'round', $yearId, $roundId);
            }
        }
    }

    private function createInProgressRound(Section $section, int $yearId, int $challengeId, User $student, MiniGames $gameGenerator): void
    {
        DB::table('game_rounds')->insert([
            'section_id' => $section->id,
            'academic_year_id' => $yearId,
            'student_id' => $student->id,
            'challenge_id' => $challengeId,
            'game' => 'math',
            'questions' => json_encode($gameGenerator->round('math', $section->grade), JSON_THROW_ON_ERROR),
            'answered' => 2,
            'score' => 2,
            'stars' => 2,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
