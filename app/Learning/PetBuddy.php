<?php

namespace App\Learning;

final class PetBuddy
{
    // Nearest-neighbor examples: score out of five, change from the previous
    // round, message. These are fictional examples, never other children's data.
    private const EXAMPLES = [
        [0, 0, 'You kept trying all the way to the end!'],
        [0, -3, 'That was tricky. Take a breath and try one step at a time.'],
        [1, 0, 'Each try helps. Want to draw a picture to help you think?'],
        [1, -2, 'It’s okay to ask for a hint. That’s how we learn!'],
        [2, 0, 'You stuck with it! Try saying the next question out loud.'],
        [2, 2, 'Look at you go! What helped you this time?'],
        [2, -2, 'Tricky questions help us learn. Take your time.'],
        [3, 0, 'Nice practice! Can you tell me how you found an answer?'],
        [3, 2, 'Keep that idea! Try it on another question.'],
        [3, -2, 'You finished a whole round! Let’s take a stretch break.'],
        [4, 0, 'Great work! Can you think of another way to solve one?'],
        [4, 2, 'Your practice is paying off! What did you try this time?'],
        [5, 0, 'You’re on a roll! Can you make up a question of your own?'],
        [5, 3, 'Way to go! Show someone how you did it.'],
    ];

    /** @return list<string> */
    public function cheers(int $rounds, int $mastered, ?int $latestScore, ?int $previousScore): array
    {
        $messages = [];
        if ($mastered > 0) {
            $messages[] = 'You reached a learning goal! What can you do now?';
        }
        if ($latestScore !== null) {
            $change = $latestScore - ($previousScore ?? $latestScore);
            $examples = self::EXAMPLES;
            // Give the latest result more weight than a swing between games.
            $distance = static fn (array $example): int => 2 * ($example[0] - $latestScore) ** 2 + ($example[1] - $change) ** 2;
            usort($examples, static fn ($a, $b) => $distance($a) <=> $distance($b));

            return [$examples[0][2], ...$messages, $examples[1][2], $examples[2][2]];
        }

        return [
            ...$messages,
            $rounds > 0 ? 'You finished a game! Give yourself a high five.' : 'Let’s learn together, one little step at a time!',
            'What’s one thing you’d like to learn today?',
            'Mistakes are clues. They help us know what to try next!',
        ];
    }
}
