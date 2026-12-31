<?php

namespace Tests\Unit;

use App\Learning\PetBuddy;
use PHPUnit\Framework\TestCase;

class PetBuddyTest extends TestCase
{
    public function test_messages_fit_new_learners_and_first_mastery(): void
    {
        $buddy = new PetBuddy;
        $welcome = $buddy->cheers(0, 0, null, null);
        $goal = $buddy->cheers(0, 1, null, null);
        $this->assertGreaterThanOrEqual(3, count($welcome));
        $this->assertStringContainsString('learning goal', $goal[0]);
        $this->assertNotContains($goal[0], $welcome);
    }

    public function test_nearest_messages_reflect_both_effort_and_recent_change(): void
    {
        $buddy = new PetBuddy;
        $firstTry = $buddy->cheers(1, 0, 0, null);
        $this->assertStringContainsString('kept trying', $firstTry[0]);
        $this->assertNotSame($firstTry[0], $buddy->cheers(1, 0, 5, null)[0]);
        $this->assertNotSame($buddy->cheers(2, 0, 3, 1)[0], $buddy->cheers(2, 0, 3, 5)[0]);
        for ($last = 0; $last <= 5; $last++) {
            for ($previous = 0; $previous <= 5; $previous++) {
                $cheers = $buddy->cheers(2, 1, $last, $previous);
                $this->assertCount(4, array_unique($cheers));
            }
        }
    }
}
