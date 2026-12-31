<?php

namespace App\Learning;

use InvalidArgumentException;
use Random\Randomizer;

/**
 * @phpstan-type Question array{prompt: string, choices: list<string>, answer: string}
 */
final class MiniGames
{
    public const GAMES = ['math', 'words'];

    public const LENGTH = 5;

    // Each pair of grades shares a vocabulary bank.
    private const WORDS = [
        [
            'SUN' => 'It lights up the sky during the day.',
            'CAT' => 'A pet that says meow.',
            'HAT' => 'You wear it on your head.',
            'BEE' => 'A tiny insect that makes honey.',
            'BED' => 'You sleep in it at night.',
            'EGG' => 'A chick hatches from it.',
            'BUS' => 'A big vehicle that takes children to school.',
            'FISH' => 'It swims with fins and breathes with gills.',
            'BOOK' => 'It has pages you can read.',
            'MOON' => 'It circles Earth and shines at night.',
            'KITE' => 'You fly it on a string in the wind.',
            'RAIN' => 'Water that falls from clouds.',
            'MILK' => 'A white drink that comes from cows.',
            'TREE' => 'It has a trunk, branches and leaves.',
            'FROG' => 'It starts life as a tadpole.',
            'BOAT' => 'You can row it across a lake.',
        ],
        [
            'RIVER' => 'A long stream of water that flows downhill.',
            'CLOCK' => 'Its two hands point to the hour and minute.',
            'OCEAN' => 'A huge body of salt water.',
            'CLOUD' => 'A group of tiny water drops floating in the sky.',
            'SEED' => 'Plant it in soil to grow a new plant.',
            'SHELL' => 'A snail carries this hard cover on its back.',
            'HONEY' => 'Bees make this sweet, sticky food.',
            'LIGHT' => 'It helps your eyes see in the dark.',
            'BRIDGE' => 'A path built over water or a road.',
            'GARDEN' => 'A place to grow flowers and vegetables.',
            'SHADOW' => 'The dark shape you make when you block light.',
            'PENCIL' => 'You can sharpen it to write or draw.',
            'ISLAND' => 'Land with water on every side.',
            'PLANET' => 'Earth is one of eight that orbit the Sun.',
            'WINTER' => 'The coldest season of the year.',
            'MIRROR' => 'Look into it to see your reflection.',
        ],
        [
            'COMPASS' => 'A tool with a needle that points north.',
            'GRAVITY' => 'The force that pulls a falling apple to Earth.',
            'HABITAT' => 'The natural home of a plant or animal.',
            'VOLCANO' => 'A mountain that can erupt with lava.',
            'FOSSIL' => 'A trace of ancient life preserved in rock.',
            'GALAXY' => 'A vast group of stars like the Milky Way.',
            'EQUATOR' => 'An imaginary line halfway between the poles.',
            'ECLIPSE' => 'One happens when the Moon blocks our view of the Sun.',
            'OXYGEN' => 'The gas our lungs take from the air.',
            'MAMMAL' => 'An animal that feeds its young with milk.',
            'FRACTION' => 'A number written with a numerator and denominator.',
            'PARALLEL' => 'Lines in a plane that stay the same distance apart.',
            'TRIANGLE' => 'A shape with three straight sides.',
            'DIAMETER' => 'A line across a circle through its center.',
            'SYNONYM' => 'A word with the same meaning as another word.',
            'ANTONYM' => 'A word with the opposite meaning of another word.',
        ],
    ];

    public function __construct(private readonly Randomizer $random = new Randomizer) {}

    /** @return list<Question> */
    public function round(string $game, int $grade): array
    {
        if ($grade < 1 || $grade > 6 || ! in_array($game, self::GAMES, true)) {
            throw new InvalidArgumentException('Unknown game or grade.');
        }

        if ($game === 'words') {
            return $this->words(self::WORDS[intdiv($grade - 1, 2)]);
        }

        $questions = [];
        while (count($questions) < self::LENGTH) {
            $question = $this->math($grade);
            $questions[$question['prompt']] = $question;
        }

        return array_values($questions);
    }

    /**
     * @param  array<string, string>  $bank
     * @return list<Question>
     */
    private function words(array $bank): array
    {
        $questions = [];
        $words = $this->random->shuffleArray(array_keys($bank));
        foreach (array_slice($words, 0, self::LENGTH) as $word) {
            $letters = $this->random->shuffleBytes($word);
            if ($letters === $word) {
                $letters = substr($word, 1).$word[0];
            }
            $questions[] = ['prompt' => $bank[$word], 'choices' => str_split($letters), 'answer' => $word];
        }

        return $questions;
    }

    /** @return Question */
    private function math(int $grade): array
    {
        $limit = [1 => 20, 100, 200, 500, 1000, 2000][$grade];
        $factor = [1 => 0, 0, 10, 12, 20, 25][$grade];
        if ($factor && $this->random->getInt(0, 1)) {
            $a = $this->random->getInt(2, $factor);
            $b = $this->random->getInt(2, min(12, $factor));
            $product = $a * $b;
            [$prompt, $answer] = $this->random->getInt(0, 1)
                ? ["$a × $b", $product]
                : ["$product ÷ $b", $a];
        } else {
            $sum = $this->random->getInt(3, $limit);
            $a = $this->random->getInt(1, $sum - 1);
            $b = $sum - $a;
            [$prompt, $answer] = $this->random->getInt(0, 1)
                ? ["$a + $b", $sum]
                : ["$sum − $b", $a];
        }

        $nearby = range(max(0, $answer - 5), min($limit, $answer + 5));
        $others = $this->random->shuffleArray(array_diff($nearby, [$answer]));
        $choices = $this->random->shuffleArray([$answer, ...array_slice($others, 0, 3)]);

        return ['prompt' => $prompt, 'choices' => array_map('strval', $choices), 'answer' => (string) $answer];
    }
}
