<?php

namespace Database\Seeders;

use App\Models\School;
use App\Models\Section;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ClassBoardExamplesSeeder extends Seeder
{
    /** @var array<int, list<array{prompt: string, choices: list<string>, answer: int}>> */
    private const QUESTIONS = [
        1 => [
            ['prompt' => 'What does a young plant need to grow?', 'choices' => ['Shoes and a hat', 'Light and water', 'A dark cupboard'], 'answer' => 1],
            ['prompt' => 'Which part takes in water from the soil?', 'choices' => ['The roots', 'The flower', 'The fruit'], 'answer' => 0],
            ['prompt' => 'Where should you place a seedling?', 'choices' => ['In a closed box', 'Under a chair', 'In a sunny place'], 'answer' => 2],
        ],
        2 => [
            ['prompt' => 'What usually appears first when a seed sprouts?', 'choices' => ['A fruit', 'A root', 'A flower'], 'answer' => 1],
            ['prompt' => 'How can you compare two plants?', 'choices' => ['Guess their ages', 'Measure their heights', 'Move one to a closet'], 'answer' => 1],
            ['prompt' => 'Which is a fair way to test plant growth?', 'choices' => ['Change water and light together', 'Use the same water and change one condition', 'Use a different seed each day'], 'answer' => 1],
        ],
        3 => [
            ['prompt' => 'Which part of a plant absorbs water?', 'choices' => ['Petal', 'Fruit', 'Root'], 'answer' => 2],
            ['prompt' => 'What is a useful way to record a plant each week?', 'choices' => ['Change its name', 'Guess without looking', 'Draw and measure it'], 'answer' => 2],
            ['prompt' => "Where does most of a plant's food-making happen?", 'choices' => ['Leaves', 'Roots', 'Seeds'], 'answer' => 0],
        ],
        4 => [
            ['prompt' => 'What can a plant use sunlight to make?', 'choices' => ['Soil', 'Its own food', 'Rain clouds'], 'answer' => 1],
            ['prompt' => 'Why does a flowering plant make seeds?', 'choices' => ['To make its leaves blue', 'To warm the soil', 'To grow new plants'], 'answer' => 2],
            ['prompt' => 'Which evidence can help compare plant growth?', 'choices' => ['Weekly height measurements', 'A guess from memory', 'The pot’s color'], 'answer' => 0],
        ],
        5 => [
            ['prompt' => 'Which resource do leaves take in for photosynthesis?', 'choices' => ['Sand', 'Carbon dioxide', 'Salt'], 'answer' => 1],
            ['prompt' => 'What job do roots do?', 'choices' => ['Catch sunlight', 'Make seeds', 'Absorb water and anchor the plant'], 'answer' => 2],
            ['prompt' => 'What makes a plant investigation fair?', 'choices' => ['Use a different plant every day', 'Skip recorded measurements', 'Change one factor at a time'], 'answer' => 2],
        ],
        6 => [
            ['prompt' => 'What energy powers photosynthesis?', 'choices' => ['Sound energy', 'Magnetic energy', 'Light energy'], 'answer' => 2],
            ['prompt' => 'How does water reach leaves from the soil?', 'choices' => ['It appears inside each leaf', 'It travels up through plant tissues', 'It travels down from the Sun'], 'answer' => 1],
            ['prompt' => 'Which observation best supports a growth claim?', 'choices' => ['Repeated measurements over time', 'One guess on the first day', 'The shape of the flower pot'], 'answer' => 0],
        ],
    ];

    /** @var array<int, string> */
    private const MATERIALS = [
        1 => 'Look closely at a seedling. Draw its roots, stem, and leaves. Give the plant light and water. Draw it again next week.',
        2 => 'Place a damp seed in a clear cup. Watch for a root and a shoot. Record what you see and keep the cup where it gets light.',
        3 => 'Observe a flowering plant. Label its roots, stem, leaves, and flower. Record one way each part helps the plant.',
        4 => 'Compare two seedlings in equal light. Give each the same amount of water and measure the stems once a week.',
        5 => 'Plan a fair investigation. Change one growing condition at a time and record measurements before making a claim.',
        6 => 'Use light, water, and carbon dioxide as you model photosynthesis. Draw how resources move from the environment into a plant.',
    ];

    public function run(School $school): void
    {
        $year = $school->academicYears()->where('is_current', true)->first();
        if (! $year) {
            return;
        }

        foreach ($school->sections()->where('academic_year_id', $year->id)->orderBy('grade')->get() as $section) {
            $teacher = $section->teachers()->where('users.school_id', $school->id)
                ->where('role', 'teacher')->where('active', true)->orderBy('users.id')->first();
            if (! $teacher) {
                continue;
            }

            $this->createMaterial($school, $section, $teacher);
            $quiz = $this->createQuiz($school, $section, $teacher);
            if ($section->grade === 1 && $quiz) {
                $this->createExampleScores($section, $quiz);
            }
        }

        $this->linkScienceExamples($school);
    }

    // Recognize only the seeded quiz questions and generated PDF, never a teacher's topic by title alone.
    public function linkScienceExamples(School $school): void
    {
        $science = $school->subjects()->where('name', 'Science')->pluck('id', 'grade');
        $examples = DB::table('class_posts as p')->join('class_post_section as target', 'target.class_post_id', '=', 'p.id')
            ->join('sections as s', 'target.section_id', '=', 's.id')
            ->where('p.school_id', $school->id)->where('s.school_id', $school->id)
            ->whereColumn('s.academic_year_id', 'p.academic_year_id')
            ->whereNull('p.subject_id')->where('p.author_role', 'teacher')->where('p.school_wide', false)
            ->where('p.title', 'like', 'Grade % plant %')
            ->whereNotExists(fn ($q) => $q->from('class_post_section as other')
                ->whereColumn('other.class_post_id', 'p.id')->whereColumn('other.section_id', '!=', 's.id'))
            ->get(['p.id', 'p.title', 'p.kind', 'p.questions', 'p.attachments', 's.grade']);
        foreach ($examples as $post) {
            $grade = $post->grade;
            if (! is_int($grade) || ! isset($science[$grade], self::QUESTIONS[$grade])) {
                continue;
            }
            $quiz = $post->kind === 'quizzes' && $post->title === "Grade $grade plant science practice"
                && json_decode($post->questions, true) == self::QUESTIONS[$grade];
            $guide = $post->kind === 'materials' && $post->title === "Grade $grade plant observation guide"
                && (json_decode($post->attachments, true)[0]['path'] ?? null) === "class-posts/{$school->id}/sample-grade-$grade-plant-guide.pdf";
            if ($quiz || $guide) {
                DB::table('class_posts')->where('school_id', $school->id)->where('id', $post->id)
                    ->whereNull('subject_id')->update(['subject_id' => $science[$grade]]);
            }
        }
    }

    private function createMaterial(School $school, Section $section, User $teacher): void
    {
        $title = 'Grade '.$section->grade.' plant observation guide';
        if (DB::table('class_posts')->where('school_id', $school->id)->where('kind', 'materials')->where('title', $title)->exists()) {
            return;
        }

        $path = 'class-posts/'.$school->id.'/sample-grade-'.$section->grade.'-plant-guide.pdf';
        $content = $this->pdf([
            'Campus classroom material',
            $title,
            '',
            ...explode("\n", wordwrap(self::MATERIALS[$section->grade], 76, "\n", true)),
            '',
            'Observation prompts',
            '1. What do you notice?',
            '2. What did you measure or record?',
            '3. What question would you like to investigate next?',
        ]);
        if (! Storage::disk('local')->put($path, $content)) {
            return;
        }

        $this->createPost($school, $section, $teacher, 'materials', $title,
            'Read the short guide, make your observations, and bring your notes to class.', [], [[
                'path' => $path, 'size' => strlen($content), 'name' => 'Grade '.$section->grade.' plant observation guide.pdf',
            ]]);
    }

    private function createQuiz(School $school, Section $section, User $teacher): ?int
    {
        $title = 'Grade '.$section->grade.' plant science practice';
        $existing = DB::table('class_posts')->where('school_id', $school->id)->where('kind', 'quizzes')
            ->where('title', $title)->value('id');
        if ($existing) {
            return (int) $existing;
        }

        return $this->createPost($school, $section, $teacher, 'quizzes', $title,
            'Choose the best answer. You can submit this short practice quiz once.', self::QUESTIONS[$section->grade], []) ?: null;
    }

    /** @param list<array{prompt: string, choices: list<string>, answer: int}> $questions
     * @param  list<array{path: string, size: int, name: string}>  $files
     */
    private function createPost(School $school, Section $section, User $teacher, string $kind, string $title, string $message, array $questions, array $files): int
    {
        return DB::transaction(function () use ($school, $section, $teacher, $kind, $title, $message, $questions, $files) {
            $id = DB::table('class_posts')->insertGetId([
                'school_id' => $school->id,
                'author_id' => $teacher->id,
                'author_role' => 'teacher',
                'kind' => $kind,
                'audience' => 'students',
                'school_wide' => false,
                'academic_year_id' => $section->academic_year_id,
                'title' => $title,
                'message' => $message,
                'attachments' => json_encode($files, JSON_THROW_ON_ERROR),
                'questions' => json_encode($questions, JSON_THROW_ON_ERROR),
                'created_at' => now()->subDay(),
                'updated_at' => now()->subDay(),
            ]);
            DB::table('class_post_section')->insert(['class_post_id' => $id, 'section_id' => $section->id]);

            return $id;
        });
    }

    private function createExampleScores(Section $section, int $quiz): void
    {
        foreach ($section->students()->orderBy('users.id')->limit(3)->get(['users.id'])->values() as $index => $student) {
            DB::table('quiz_submissions')->insertOrIgnore([
                'class_post_id' => $quiz,
                'student_id' => $student->id,
                'section_id' => $section->id,
                'score' => [3, 2, 2][$index],
                'submitted_at' => now()->subHours($index + 1),
            ]);
        }
    }

    /** @param list<string> $lines */
    private function pdf(array $lines): string
    {
        $text = "BT\n/F1 15 Tf\n50 740 Td\n18 TL\n";
        foreach ($lines as $index => $line) {
            if ($index === 1) {
                $text .= '/F1 19 Tf '.self::pdfText($line)." Tj\n/F1 12 Tf\nT*\n";
            } elseif ($line === '') {
                $text .= "T*\n";
            } else {
                $text .= self::pdfText($line)." Tj\nT*\n";
            }
        }
        $stream = $text."ET\n";
        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
            '<< /Length '.strlen($stream)." >>\nstream\n".$stream.'endstream',
        ];
        $pdf = "%PDF-1.4\n";
        $offsets = [0];
        foreach ($objects as $index => $object) {
            $offsets[] = strlen($pdf);
            $pdf .= ($index + 1)." 0 obj\n".$object."\nendobj\n";
        }
        $xref = strlen($pdf);
        $pdf .= "xref\n0 ".(count($offsets))."\n0000000000 65535 f \n";
        foreach (array_slice($offsets, 1) as $offset) {
            $pdf .= sprintf("%010d 00000 n \n", $offset);
        }

        return $pdf."trailer\n<< /Size ".count($offsets)." /Root 1 0 R >>\nstartxref\n$xref\n%%EOF\n";
    }

    private static function pdfText(string $text): string
    {
        return '('.str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $text).')';
    }
}
