<?php

namespace Tests\Unit;

use App\Learning\MiniGames;
use InvalidArgumentException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Random\Engine\Mt19937;
use Random\Randomizer;

class MiniGamesTest extends TestCase
{
    public function test_math_rounds_have_four_distinct_choices_and_one_exact_answer(): void
    {
        $games = new MiniGames(new Randomizer(new Mt19937(15)));
        foreach (range(1, 6) as $grade) {
            $questions = $games->round('math', $grade);
            $this->assertCount(5, $questions);
            $this->assertCount(5, array_unique(array_column($questions, 'prompt')));
            foreach ($questions as $question) {
                [$a, $operator, $b] = explode(' ', $question['prompt']);
                $result = match ($operator) {
                    '+' => $a + $b,
                    '−' => $a - $b,
                    '×' => $a * $b,
                    '÷' => $a / $b,
                };
                if ($grade <= 2) {
                    $this->assertContains($operator, ['+', '−']);
                }
                $this->assertSame((string) $result, $question['answer']);
                $this->assertCount(4, $question['choices']);
                $this->assertCount(4, array_unique($question['choices']));
                $this->assertContains($question['answer'], $question['choices']);
                foreach ($question['choices'] as $choice) {
                    $this->assertIsString($choice);
                    $this->assertMatchesRegularExpression('/^[0-9]+$/', $choice);
                }
            }
        }
    }

    public function test_word_tiles_are_scrambled_and_preserve_every_letter(): void
    {
        $games = new MiniGames(new Randomizer(new Mt19937(18)));
        foreach (range(1, 6) as $grade) {
            $questions = $games->round('words', $grade);
            $this->assertCount(5, $questions);
            $this->assertCount(5, array_unique(array_column($questions, 'answer')));
            foreach ($questions as $question) {
                $this->assertNotEmpty($question['prompt']);
                $this->assertMatchesRegularExpression('/^[A-Z]{3,8}$/', $question['answer']);
                $this->assertNotSame($question['answer'], implode($question['choices']));
                $this->assertEqualsCanonicalizing(str_split($question['answer']), $question['choices']);
            }
        }
    }

    public static function invalidRounds(): array
    {
        return [['math', 0], ['words', 7], ['unknown', 4]];
    }

    #[DataProvider('invalidRounds')]
    public function test_rejects_unknown_grades_and_games(string $game, int $grade): void
    {
        $this->expectException(InvalidArgumentException::class);
        (new MiniGames)->round($game, $grade);
    }
}
